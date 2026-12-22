use super::*;
use ring::hmac;

pub fn staff(headers: &HeaderMap) -> bool {
    let token = env::var("BAO_SUPPORT_TOKEN").unwrap_or_default();
    let Some(value) = headers.get("x-bao-admin") else {
        return false;
    };
    if token.len() < 32 {
        return false;
    }
    let key = hmac::Key::new(hmac::HMAC_SHA256, token.as_bytes());
    hmac::verify(
        &key,
        value.as_bytes(),
        hmac::sign(&key, token.as_bytes()).as_ref(),
    )
    .is_ok()
}
pub async fn audit(
    State(s): State<App>,
    req: axum::extract::Request,
    next: axum::middleware::Next,
) -> Response {
    let action = match req.uri().path().rsplit('/').next().unwrap_or_default() {
        "sms" => "sms",
        "omni" => "omni",
        "google" => "google",
        "batch" => "model_batch",
        "models" => "models",
        "manage" => "manage",
        "tickets" => "tickets",
        "content" => "content",
        "instructions" => "instructions",
        "coupon" => "coupon",
        _ => "",
    };
    let log = req.method() == "POST" && req.uri().path().contains("/admin/") && !action.is_empty();
    let actor = if staff(req.headers()) {
        "support"
    } else {
        "admin"
    };
    let response = next.run(req).await;
    if log
        && response.status().is_success()
        && query("INSERT INTO audit_events(id,actor,action,created) VALUES($1,$2,$3,$4)")
            .bind(id())
            .bind(actor)
            .bind(action)
            .bind(now())
            .execute(&s.db)
            .await
            .is_err()
    {
        tracing::error!("audit storage unavailable")
    }
    response
}
pub async fn log(State(s): State<App>, headers: HeaderMap) -> Result {
    integrations::admin(&s, &headers)?;
    let rows: Vec<(String, String, i64)> = sqlx::query_as(
        "SELECT actor,action,created FROM audit_events ORDER BY created DESC LIMIT 100",
    )
    .fetch_all(&s.db)
    .await?;
    Ok(Json(json!(rows)))
}
fn allow(s: &App, h: &HeaderMap) -> Result<()> {
    if staff(h) {
        s.rate("support".into(), 60)
    } else {
        integrations::admin(s, h)
    }
}
#[derive(Deserialize)]
pub struct Ticket {
    kind: String,
    text: String,
}
pub async fn add(State(s): State<App>, u: User, Json(v): Json<Ticket>) -> Result {
    s.rate(format!("ticket{}", u.0), 3)?;
    if !matches!(v.kind.as_str(), "bug" | "idea" | "help") || !valid(&v.text, 1500) {
        return Err(INVALID);
    }
    query("INSERT INTO tickets(id,owner,kind,body,created,reply) VALUES($1,$2,$3,$4,$5,'')")
        .bind(id())
        .bind(u.0)
        .bind(v.kind)
        .bind(v.text)
        .bind(now())
        .execute(&s.db)
        .await?;
    ok()
}
async fn inbox(s: &App, owner: &str) -> Result {
    let rows=query("SELECT id,kind,body,created,reply FROM tickets WHERE owner=$1 OR $1='' ORDER BY created DESC LIMIT 200").bind(owner).fetch_all(&s.db).await?;
    Ok(Json(Value::Array(rows.into_iter().map(|r|json!({"id":r.get::<String,_>(0),"kind":r.get::<String,_>(1),"body":r.get::<String,_>(2),"created":r.get::<i64,_>(3),"reply":r.get::<String,_>(4)})).collect())))
}
pub async fn mine(State(s): State<App>, u: User) -> Result {
    inbox(&s, &u.0).await
}
pub async fn tickets(State(s): State<App>, h: HeaderMap) -> Result {
    allow(&s, &h)?;
    inbox(&s, "").await
}
#[derive(Deserialize)]
pub struct Reply {
    id: String,
    reply: String,
}
pub async fn answer(State(s): State<App>, h: HeaderMap, Json(v): Json<Reply>) -> Result {
    allow(&s, &h)?;
    if !valid(&v.reply, 1500) {
        return Err(INVALID);
    }
    changed(
        query("UPDATE tickets SET reply=$1 WHERE id=$2")
            .bind(v.reply)
            .bind(v.id)
            .execute(&s.db)
            .await?
            .rows_affected(),
    )
}
#[derive(Serialize, Deserialize, Default)]
pub struct Content {
    title: String,
    description: String,
    notice: String,
    changes: String,
    prompts: [String; 3],
}
pub async fn content(State(s): State<App>) -> Result {
    let raw: Option<String> = query_scalar("SELECT config FROM shop_config WHERE id='content'")
        .fetch_optional(&s.db)
        .await?;
    let c: Content = serde_json::from_str(raw.as_deref().unwrap_or("")).unwrap_or_default();
    Ok(Json(json!(c)))
}
pub async fn publish(State(s): State<App>, h: HeaderMap, Json(v): Json<Content>) -> Result {
    integrations::admin(&s, &h)?;
    if v.title.len() > 250
        || v.description.len() > 900
        || v.notice.len() > 1500
        || v.changes.len() > 6000
        || v.prompts.iter().any(|p| p.chars().count() > 80)
    {
        return Err(INVALID);
    }
    query("INSERT INTO shop_config(id,config) VALUES('content',$1) ON CONFLICT(id) DO UPDATE SET config=excluded.config").bind(json!(v).to_string()).execute(&s.db).await?;
    ok()
}
#[derive(Serialize, Deserialize)]
pub struct Instructions {
    pub prompt: String,
    pub temperature: u16,
}
pub async fn revise(State(s): State<App>, h: HeaderMap, Json(v): Json<Instructions>) -> Result {
    integrations::admin(&s, &h)?;
    if v.prompt.len() > 4000 || v.temperature > 200 {
        return Err(INVALID);
    }
    query("INSERT INTO prompt_versions(id,created,config) VALUES($1,$2,$3)")
        .bind(id())
        .bind(now())
        .bind(json!(v).to_string())
        .execute(&s.db)
        .await?;
    ok()
}
pub async fn versions(State(s): State<App>, h: HeaderMap) -> Result {
    integrations::admin(&s, &h)?;
    let rows: Vec<(i64, String)> = sqlx::query_as(
        "SELECT created,config FROM prompt_versions ORDER BY created DESC,id DESC LIMIT 30",
    )
    .fetch_all(&s.db)
    .await?;
    Ok(Json(json!(rows)))
}
pub async fn active(s: &App) -> Result<Option<Instructions>> {
    let raw: Option<String> =
        query_scalar("SELECT config FROM prompt_versions ORDER BY created DESC,id DESC LIMIT 1")
            .fetch_optional(&s.db)
            .await?;
    raw.map(|r| serde_json::from_str(&r).map_err(|_| INVALID))
        .transpose()
}
