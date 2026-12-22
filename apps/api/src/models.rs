use super::*;

#[derive(Serialize, Deserialize)]
#[serde(deny_unknown_fields)]
pub struct Preference {
    pub enabled: bool,
    name: String,
    badge: String,
    #[serde(default)]
    pub rules: brain::Rules,
}

pub async fn preferences(
    s: &App,
    source: &str,
    ids: &[String],
) -> Result<HashMap<String, Preference>> {
    let rows: Vec<(String, i64, String, String,String)> = sqlx::query_as(
        "SELECT p.model_id,p.enabled,p.display_name,p.badge,COALESCE(r.config,'{}') FROM model_preferences p LEFT JOIN model_rules r ON r.source=p.source AND r.model_id=p.model_id WHERE p.source=$1",
    )
    .bind(source)
    .fetch_all(&s.db)
    .await?;
    let available: std::collections::HashSet<_> = ids.iter().collect();
    rows.into_iter()
        .filter(|(id, ..)| available.contains(id))
        .map(|(id, enabled, name, badge, raw)| {
            Ok((
                id,
                Preference {
                    enabled: enabled != 0,
                    name,
                    badge,
                    rules: serde_json::from_str(&raw).map_err(|_| INVALID)?,
                },
            ))
        })
        .collect()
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
    let rates: Vec<(String, i64, i64, i64)> = sqlx::query_as(
        "SELECT model_id,incoming,outgoing,effective FROM model_rates WHERE source=$1",
    )
    .bind(&source)
    .fetch_all(&s.db)
    .await?;
    Ok(Json(
        json!({"rates":rates,"models":ids,"settings":settings,"source":source}),
    ))
}

#[derive(Deserialize)]
pub struct Change {
    source: String,
    id: String,
    settings: Preference,
    rates: Option<[i64; 2]>,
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
    let mut tx = s.db.begin().await?;
    pref.rules.validate()?;
    query("INSERT INTO model_rules(source,model_id,config) VALUES($1,$2,$3) ON CONFLICT(source,model_id) DO UPDATE SET config=excluded.config").bind(&source).bind(&change.id).bind(json!(pref.rules).to_string()).execute(&mut *tx).await?;
    if let Some([a, b]) = change.rates {
        if [a, b].iter().any(|v| !(0..=1_000_000_000).contains(v)) {
            return Err(INVALID);
        }
        query("INSERT INTO model_rates(source,model_id,incoming,outgoing,effective) VALUES($1,$2,$3,$4,$5)
        ON CONFLICT(source,model_id) DO UPDATE SET incoming=excluded.incoming,outgoing=excluded.outgoing,effective=excluded.effective
        WHERE model_rates.incoming<>excluded.incoming OR model_rates.outgoing<>excluded.outgoing")
        .bind(&source).bind(&change.id).bind(a).bind(b).bind(now()).execute(&mut *tx).await?;
    }
    query("INSERT INTO model_preferences(source,model_id,enabled,display_name,badge) VALUES($1,$2,$3,$4,$5)
           ON CONFLICT(source,model_id) DO UPDATE SET enabled=excluded.enabled,display_name=excluded.display_name,badge=excluded.badge")
        .bind(source).bind(change.id).bind(i64::from(pref.enabled)).bind(&pref.name).bind(&pref.badge).execute(&mut *tx).await?;
    tx.commit().await?;
    Ok(Json(json!(pref)))
}

// USD per million tokens, stored as microdollars. Costs are nanodollars.
pub async fn usage(State(s): State<App>, headers: HeaderMap) -> Result {
    integrations::admin(&s, &headers)?;
    type UsageRow = (String, i64, i64, i64, i64, i64, i64, i64);
    let rows: Vec<UsageRow> = sqlx::query_as(
        "SELECT model_id,COUNT(*),CAST(SUM(CASE WHEN tokens>=0 THEN tokens ELSE 0 END) AS BIGINT),
 COUNT(CASE WHEN tokens<0 THEN 1 END),
 CAST(SUM(CASE WHEN reported>=0 THEN reported ELSE 0 END) AS BIGINT),
 CAST(SUM(CASE WHEN estimated>=0 THEN estimated ELSE 0 END) AS BIGINT),
 COUNT(CASE WHEN reported<0 AND estimated<0 THEN 1 END),
 COUNT(CASE WHEN reported>=0 THEN 1 END)
 FROM model_usage WHERE started >= $1 GROUP BY model_id ORDER BY COUNT(*) DESC,model_id",
    )
    .bind(now() - 30 * 86400000)
    .fetch_all(&s.db)
    .await?;
    Ok(Json(json!(rows)))
}

pub fn public_settings(prefs: &HashMap<String, Preference>) -> Value {
    Value::Object(
        prefs
            .iter()
            .map(|(id, p)| {
                (
                    id.clone(),
                    json!({"enabled":p.enabled,"name":p.name,"badge":p.badge}),
                )
            })
            .collect(),
    )
}

#[derive(Deserialize)]
pub struct Batch {
    source: String,
    ids: Vec<String>,
    enabled: bool,
}
pub async fn batch(State(s): State<App>, headers: HeaderMap, Json(v): Json<Batch>) -> Result {
    integrations::admin(&s, &headers)?;
    let (source, ids) = inventory(&s, false).await?;
    let allowed: std::collections::HashSet<_> = ids.into_iter().collect();
    let selected: std::collections::BTreeSet<_> = v.ids.iter().collect();
    if v.source != source
        || selected.is_empty()
        || selected.len() != v.ids.len()
        || selected.iter().any(|id| !allowed.contains(*id))
    {
        return Err(INVALID);
    }
    let mut tx = s.db.begin().await?;
    for id in selected {
        query("INSERT INTO model_preferences(source,model_id,enabled,display_name,badge) VALUES($1,$2,$3,'','') ON CONFLICT(source,model_id) DO UPDATE SET enabled=excluded.enabled").bind(&source).bind(id).bind(i64::from(v.enabled)).execute(&mut *tx).await?;
    }
    tx.commit().await?;
    Ok(Json(json!({"updated":v.ids.len()})))
}
