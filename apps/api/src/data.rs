use super::*;
#[derive(Serialize, Deserialize, Clone)]
#[serde(default, deny_unknown_fields)]
pub struct Settings {
    pub name: String,
    pub bio: String,
    pub email: String,
    pub city: String,
    pub outfit: String,
    pub language: String,
    pub theme: String,
    pub memory: bool,
    pub achievements: bool,
    pub style: String,
    pub mode: usize,
    pub tones: [[u8; 5]; 8],
    pub introduced: bool,
}
impl Default for Settings {
    fn default() -> Self {
        Self {
            name: String::new(),
            bio: String::new(),
            email: String::new(),
            city: String::new(),
            outfit: String::new(),
            language: "fa".into(),
            theme: "system".into(),
            memory: true,
            achievements: false,
            style: "adaptive".into(),
            mode: 0,
            tones: [[2, 3, 2, 1, 3]; 8],
            introduced: false,
        }
    }
}
pub async fn prefs(s: &App, u: &str) -> Result<Settings> {
    let raw: String = query_scalar("SELECT settings FROM accounts WHERE id=$1")
        .bind(u)
        .fetch_one(&s.db)
        .await?;
    serde_json::from_str(&raw).map_err(|_| INVALID)
}
pub async fn settings(State(s): State<App>, u: User) -> Result {
    let username: String = query_scalar("SELECT username FROM accounts WHERE id=$1")
        .bind(&u.0)
        .fetch_one(&s.db)
        .await?;
    let route = shop::route(&s).await?;
    Ok(Json(
        json!({"username":username,"settings":prefs(&s,&u.0).await?,"models":route.models,"modelSettings":models::public_settings(&route.settings),"ready":!route.key.is_empty()&&!route.models.is_empty()}),
    ))
}
pub async fn save(State(s): State<App>, u: User, Json(v): Json<Value>) -> Result {
    let mut obj = json!(prefs(&s, &u.0).await?);
    obj.as_object_mut()
        .unwrap()
        .extend(v.as_object().ok_or(INVALID)?.clone());
    let p: Settings = serde_json::from_value(obj.clone()).map_err(|_| INVALID)?;
    if !p.outfit.is_empty() && !shop::owned(&s, &u.0, &p.outfit).await? {
        return Err(INVALID);
    }
    if p.mode >= 8
        || p.tones.iter().flatten().any(|v| *v > 5)
        || p.bio.len() > 1500
        || p.email.len() > 254
        || p.city.len() > 160
        || p.name.len() > 160
        || !matches!(p.language.as_str(), "fa" | "en")
        || !matches!(
            p.theme.as_str(),
            "light"
                | "dark"
                | "system"
                | "gothic"
                | "programming"
                | "frost"
                | "jungle"
                | "rain"
                | "sunset"
        )
        || !matches!(p.style.as_str(), "adaptive" | "brief" | "detailed")
    {
        return Err(INVALID);
    }
    query("UPDATE accounts SET settings=$1 WHERE id=$2")
        .bind(obj.to_string())
        .bind(u.0)
        .execute(&s.db)
        .await?;
    Ok(Json(obj))
}
fn conversation(r: sqlx::any::AnyRow) -> Value {
    json!({"expires":r.try_get::<i64,_>("expires").unwrap_or(0),"pinned":r.try_get::<i64,_>("pinned").unwrap_or(0)!=0,"archived":r.try_get::<i64,_>("archived").unwrap_or(0)!=0,"folder":r.try_get::<String,_>("folder").unwrap_or_default(),"id":r.get::<String,_>("id"),"title":r.get::<String,_>("title"),"updated":r.get::<i64,_>("updated"),"summary":r.get::<String,_>("summary")})
}
pub async fn list(State(s): State<App>, u: User) -> Result {
    Ok(Json(
        query("SELECT c.*,COALESCE(x.expires,0) AS expires,COALESCE(t.folder,'') AS folder,COALESCE(t.pinned,0) AS pinned,COALESCE(t.archived,0) AS archived FROM conversations c LEFT JOIN chat_tags t ON t.chat=c.id LEFT JOIN temporary_chats x ON x.chat=c.id WHERE c.owner=$1 AND x.chat IS NULL ORDER BY pinned DESC,c.updated DESC")
            .bind(u.0)
            .fetch_all(&s.db)
            .await?
            .into_iter()
            .map(conversation)
            .collect(),
    ))
}
pub async fn one(State(s): State<App>, u: User, Path(cid): Path<String>) -> Result {
    Ok(Json(conversation(
        query("SELECT c.*,COALESCE(x.expires,0) AS expires FROM conversations c LEFT JOIN temporary_chats x ON x.chat=c.id WHERE c.owner=$1 AND c.id=$2 AND (x.expires IS NULL OR x.expires>$3)")
            .bind(u.0)
            .bind(cid).bind(now())
            .fetch_one(&s.db)
            .await?,
    )))
}
#[derive(Deserialize)]
pub struct Title {
    title: String,
    id: Option<String>,
    #[serde(default)]
    temporary: bool,
}
pub async fn create(state: State<App>, u: User, Json(v): Json<Title>) -> Result {
    if !valid(&v.title, 100) {
        return Err(INVALID);
    }
    let cid = v.id.unwrap_or_else(id);
    Uuid::parse_str(&cid).map_err(|_| INVALID)?;
    let mut tx = state.db.begin().await?;
    let created=query("INSERT INTO conversations(id,owner,title,updated) VALUES($1,$2,$3,$4) ON CONFLICT(id) DO NOTHING").bind(&cid).bind(&u.0).bind(v.title.trim()).bind(now()).execute(&mut *tx).await?.rows_affected();
    if created > 0 && v.temporary {
        query("INSERT INTO temporary_chats(chat,expires) VALUES($1,$2)")
            .bind(&cid)
            .bind(now() + 86400000)
            .execute(&mut *tx)
            .await?;
    }
    tx.commit().await?;
    one(state, u, Path(cid)).await
}
pub async fn rename(
    State(s): State<App>,
    u: User,
    Path(cid): Path<String>,
    Json(v): Json<Title>,
) -> Result {
    if !valid(&v.title, 100) {
        return Err(INVALID);
    }
    changed(
        query("UPDATE conversations SET title=$1 WHERE owner=$2 AND id=$3")
            .bind(v.title.trim())
            .bind(u.0)
            .bind(cid)
            .execute(&s.db)
            .await?
            .rows_affected(),
    )
}
pub async fn delete_chat(State(s): State<App>, u: User, Path(cid): Path<String>) -> Result {
    let mut tx = s.db.begin().await?;
    query("DELETE FROM notebooks WHERE owner=$1 AND kind='draft' AND item=$2")
        .bind(&u.0)
        .bind(&cid)
        .execute(&mut *tx)
        .await?;
    let _ = changed(
        query("DELETE FROM conversations WHERE owner=$1 AND id=$2")
            .bind(u.0)
            .bind(cid)
            .execute(&mut *tx)
            .await?
            .rows_affected(),
    )?;
    tx.commit().await?;
    ok()
}
#[derive(Deserialize)]
pub struct Page {
    before: Option<i64>,
}
fn turn(r: sqlx::any::AnyRow) -> Value {
    json!({"id":r.get::<String,_>("id"),"chat":r.get::<String,_>("chat"),"prompt":r.get::<String,_>("prompt"),"answer":r.get::<String,_>("answer"),"created":r.get::<i64,_>("created"),"feedback":r.get::<i64,_>("feedback"),"image":r.get::<String,_>("attachment")})
}
pub async fn history(
    State(s): State<App>,
    u: User,
    Path(cid): Path<String>,
    Query(p): Query<Page>,
) -> Result {
    let _ = one(State(s.clone()), u, Path(cid.clone())).await?;
    Ok(Json(
        query("SELECT * FROM turns WHERE chat=$1 AND created<$2 ORDER BY created DESC LIMIT 20")
            .bind(cid)
            .bind(p.before.unwrap_or(i64::MAX))
            .fetch_all(&s.db)
            .await?
            .into_iter()
            .rev()
            .map(turn)
            .collect(),
    ))
}
#[derive(Deserialize)]
pub struct Vote {
    feedback: i64,
}
pub async fn feedback(
    State(s): State<App>,
    u: User,
    Path(mid): Path<String>,
    Json(v): Json<Vote>,
) -> Result {
    if !(-1..=1).contains(&v.feedback) {
        return Err(INVALID);
    }
    changed(query("UPDATE turns SET feedback=$1 WHERE id=$2 AND answer<>'' AND chat IN (SELECT id FROM conversations WHERE owner=$3)").bind(v.feedback).bind(mid).bind(u.0).execute(&s.db).await?.rows_affected())
}
pub async fn records(State(s): State<App>, u: User) -> Result {
    let rows=query("SELECT id,kind,created,content,COALESCE(parent,'') AS goal,done,reminder FROM records WHERE owner=$1 ORDER BY created DESC").bind(u.0).fetch_all(&s.db).await?;
    Ok(Json(rows.into_iter().map(|r|json!({"id":r.get::<String,_>("id"),"kind":r.get::<String,_>("kind"),"created":r.get::<i64,_>("created"),"content":r.get::<String,_>("content"),"parent":r.get::<String,_>("goal"),"done":r.get::<i64,_>("done")==1,"reminder":r.get::<String,_>("reminder")})).collect()))
}
#[derive(Deserialize)]
pub struct Entry {
    kind: String,
    content: String,
    parent: Option<String>,
    #[serde(default)]
    reminder: String,
    #[serde(default)]
    done: bool,
}
fn validate(v: &Entry) -> Result<()> {
    if !valid(&v.content, 500) || !matches!(v.kind.as_str(), "memory" | "goal" | "progress") {
        return Err(INVALID);
    }
    if !v.reminder.is_empty()
        && (v.kind != "goal" || v.reminder.parse::<i64>().unwrap_or_default() <= 0)
    {
        return Err(INVALID);
    }
    Ok(())
}
pub async fn add(State(s): State<App>, u: User, Json(v): Json<Entry>) -> Result {
    validate(&v)?;
    if v.kind == "memory" && !prefs(&s, &u.0).await?.memory {
        return Err(Error(403, "memory_disabled"));
    }
    let parent = if v.kind == "progress" {
        Some(
            query_scalar::<_, String>(
                "SELECT id FROM records WHERE owner=$1 AND kind='goal' AND id=$2",
            )
            .bind(&u.0)
            .bind(v.parent.ok_or(INVALID)?)
            .fetch_one(&s.db)
            .await?,
        )
    } else {
        None
    };
    let rid = id();
    query("INSERT INTO records(id,owner,kind,content,created,parent,reminder) VALUES($1,$2,$3,$4,$5,$6,$7)").bind(&rid).bind(u.0).bind(v.kind).bind(v.content).bind(now()).bind(parent).bind(v.reminder).execute(&s.db).await?;
    Ok(Json(json!({"id":rid})))
}
pub async fn edit(
    State(s): State<App>,
    u: User,
    Path(rid): Path<String>,
    Json(v): Json<Entry>,
) -> Result {
    validate(&v)?;
    changed(query("UPDATE records SET content=$1,reminder=$2,done=$3 WHERE id=$4 AND owner=$5 AND kind=$6").bind(v.content).bind(v.reminder).bind(i64::from(v.done)).bind(rid).bind(u.0).bind(v.kind).execute(&s.db).await?.rows_affected())
}
pub async fn remove(State(s): State<App>, u: User, Path(rid): Path<String>) -> Result {
    changed(
        query("DELETE FROM records WHERE owner=$1 AND id=$2")
            .bind(u.0)
            .bind(rid)
            .execute(&s.db)
            .await?
            .rows_affected(),
    )
}
pub async fn clear(State(s): State<App>, u: User) -> Result {
    query("DELETE FROM records WHERE owner=$1 AND kind='memory'")
        .bind(u.0)
        .execute(&s.db)
        .await?;
    ok()
}
pub async fn export(State(s): State<App>, u: User) -> Result {
    s.rate(format!("export{}", u.0), 2)?;
    let messages:Vec<_>=query("SELECT turns.* FROM turns JOIN conversations c ON c.id=turns.chat WHERE c.owner=$1 AND NOT EXISTS(SELECT 1 FROM temporary_chats x WHERE x.chat=c.id) ORDER BY created").bind(&u.0).fetch_all(&s.db).await?.into_iter().map(turn).collect();
    let mut notebooks = serde_json::Map::new();
    for kind in ["journal", "letter", "draft", "planner"] {
        let notes = notebook::list(
            State(s.clone()),
            User(u.0.clone(), String::new()),
            Path(kind.to_owned()),
        )
        .await?
        .0;
        notebooks.insert(kind.to_owned(), notes);
    }
    let profile = prefs(&s, &u.0).await?;
    let username: String = query_scalar("SELECT username FROM accounts WHERE id=$1")
        .bind(&u.0)
        .fetch_one(&s.db)
        .await?;
    let chats = list(State(s.clone()), User(u.0.clone(), String::new()))
        .await?
        .0;
    Ok(Json(
        json!({"notebooks":notebooks,"username":username,"settings":profile,"conversations":chats,"messages":messages,"records":records(State(s),u).await?.0}),
    ))
}
pub async fn models(State(s): State<App>, _u: User) -> Result {
    let route = shop::route(&s).await?;
    Ok(Json(
        json!({"models":route.models,"modelSettings":models::public_settings(&route.settings),"ready":!route.key.is_empty()&&!route.models.is_empty()}),
    ))
}
