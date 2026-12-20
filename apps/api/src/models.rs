use super::*;

#[derive(Serialize, Deserialize)]
#[serde(deny_unknown_fields)]
pub struct Preference {
    pub enabled: bool,
    name: String,
    badge: String,
}

pub async fn preferences(
    s: &App,
    source: &str,
    ids: &[String],
) -> Result<HashMap<String, Preference>> {
    let rows: Vec<(String, i64, String, String)> = sqlx::query_as(
        "SELECT model_id,enabled,display_name,badge FROM model_preferences WHERE source=$1",
    )
    .bind(source)
    .fetch_all(&s.db)
    .await?;
    let available: std::collections::HashSet<_> = ids.iter().collect();
    Ok(rows
        .into_iter()
        .filter(|(id, ..)| available.contains(id))
        .map(|(id, enabled, name, badge)| {
            (
                id,
                Preference {
                    enabled: enabled != 0,
                    name,
                    badge,
                },
            )
        })
        .collect())
}

async fn inventory(s: &App, force: bool) -> Result<(String, Vec<String>)> {
    let c = integrations::load(s, "omni").await?;
    if c.enabled {
        let ids = provider::discover(s, &c, force).await?;
        Ok((c.redirect, ids))
    } else {
        Ok((s.url.clone(), s.models.clone()))
    }
}

pub async fn list(State(s): State<App>, headers: HeaderMap) -> Result {
    integrations::admin(&s, &headers)?;
    let (source, ids) = inventory(&s, true).await?;
    let settings = preferences(&s, &source, &ids).await?;
    Ok(Json(
        json!({"models":ids,"settings":settings,"source":source}),
    ))
}

#[derive(Deserialize)]
pub struct Change {
    source: String,
    id: String,
    settings: Preference,
}

pub async fn save(State(s): State<App>, headers: HeaderMap, Json(change): Json<Change>) -> Result {
    integrations::admin(&s, &headers)?;
    let mut pref = change.settings;
    pref.name = pref.name.trim().to_owned();
    pref.badge = pref.badge.trim().to_owned();
    for (text, max) in [(&pref.name, 64), (&pref.badge, 20)] {
        if text.chars().count() > max
            || text.chars().any(|c| {
                c.is_control() || matches!(c,'\u{202a}'..='\u{202e}' | '\u{2066}'..='\u{2069}')
            })
        {
            return Err(INVALID);
        }
    }
    let (source, ids) = inventory(&s, false).await?;
    if source != change.source || !ids.contains(&change.id) {
        return Err(INVALID);
    }
    query("INSERT INTO model_preferences(source,model_id,enabled,display_name,badge) VALUES($1,$2,$3,$4,$5)
           ON CONFLICT(source,model_id) DO UPDATE SET enabled=excluded.enabled,display_name=excluded.display_name,badge=excluded.badge")
        .bind(source).bind(change.id).bind(i64::from(pref.enabled)).bind(&pref.name).bind(&pref.badge).execute(&s.db).await?;
    Ok(Json(json!(pref)))
}
