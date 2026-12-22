use super::*;

#[derive(Deserialize)]
pub struct Tags {
    folder: String,
    pinned: bool,
    archived: bool,
}
pub async fn tag(
    State(s): State<App>,
    u: User,
    Path(cid): Path<String>,
    Json(v): Json<Tags>,
) -> Result {
    if v.folder.chars().count() > 50 {
        return Err(INVALID);
    }
    changed(query("INSERT INTO chat_tags(chat,folder,pinned,archived) SELECT id,$1,$2,$3 FROM conversations WHERE owner=$4 AND id=$5 ON CONFLICT(chat) DO UPDATE SET folder=excluded.folder,pinned=excluded.pinned,archived=excluded.archived")
 .bind(v.folder.trim()).bind(i64::from(v.pinned)).bind(i64::from(v.archived)).bind(u.0).bind(cid).execute(&s.db).await?.rows_affected())
}
#[derive(Deserialize)]
pub struct Search {
    q: String,
}
pub async fn search(State(s): State<App>, u: User, Json(q): Json<Search>) -> Result {
    if !valid(&q.q, 100) {
        return Err(INVALID);
    }
    let term = format!(
        "%{}%",
        q.q.to_lowercase()
            .replace('!', "!!")
            .replace('%', "!%")
            .replace('_', "!_")
    );
    let ids:Vec<String>=query_scalar("SELECT DISTINCT c.id FROM conversations c JOIN turns t ON t.chat=c.id WHERE c.owner=$1 AND NOT EXISTS(SELECT 1 FROM temporary_chats x WHERE x.chat=c.id) AND (lower(t.prompt) LIKE $2 ESCAPE '!' OR lower(t.answer) LIKE $2 ESCAPE '!')").bind(u.0).bind(term).fetch_all(&s.db).await?;
    Ok(Json(json!(ids)))
}
#[derive(Deserialize)]
pub struct Mark {
    pub favorite: bool,
}
pub async fn mark(
    State(s): State<App>,
    u: User,
    Path(mid): Path<String>,
    Json(v): Json<Mark>,
) -> Result {
    changed(query("INSERT INTO favorites(turn,marked) SELECT t.id,$1 FROM turns t JOIN conversations c ON t.chat=c.id WHERE c.owner=$2 AND t.id=$3 AND NOT EXISTS(SELECT 1 FROM temporary_chats x WHERE x.chat=c.id) ON CONFLICT(turn) DO UPDATE SET marked=excluded.marked")
 .bind(i64::from(v.favorite)).bind(u.0).bind(mid).execute(&s.db).await?.rows_affected())
}
pub async fn favorites(State(s): State<App>, u: User) -> Result {
    let rows=query("SELECT t.id,t.chat,t.answer FROM turns t JOIN conversations c ON c.id=t.chat JOIN favorites f ON f.turn=t.id WHERE c.owner=$1 AND f.marked=1 ORDER BY t.created DESC").bind(u.0).fetch_all(&s.db).await?;
    Ok(Json(Value::Array(rows.into_iter().map(|r|json!({"id":r.get::<String,_>(0),"chat":r.get::<String,_>(1),"answer":r.get::<String,_>(2)})).collect())))
}
pub async fn branch(State(s): State<App>, u: User, Path(mid): Path<String>) -> Result {
    let mut tx = s.db.begin().await?;
    let (chat,created,title):(String,i64,String)=sqlx::query_as("SELECT t.chat,t.created,c.title FROM turns t JOIN conversations c ON c.id=t.chat WHERE c.owner=$1 AND t.id=$2 AND NOT EXISTS(SELECT 1 FROM temporary_chats x WHERE x.chat=c.id)").bind(&u.0).bind(mid).fetch_one(&mut *tx).await?;
    let cid = id();
    query("INSERT INTO conversations(id,owner,title,updated) VALUES($1,$2,$3,$4)")
        .bind(&cid)
        .bind(u.0)
        .bind(format!("↳ {}", title.chars().take(96).collect::<String>()))
        .bind(now())
        .execute(&mut *tx)
        .await?;
    query(
        "INSERT INTO turns(id,chat,prompt,attachment,answer,created,attempt)
 SELECT $1 || '-' || CAST(created AS TEXT),$2,prompt,attachment,answer,created,'' FROM turns
 WHERE chat=$3 AND created<$4 AND answer<>'' ORDER BY created DESC LIMIT 100",
    )
    .bind(id())
    .bind(&cid)
    .bind(chat)
    .bind(created)
    .execute(&mut *tx)
    .await?;
    tx.commit().await?;
    Ok(Json(json!({"id":cid})))
}

#[derive(Deserialize)]
pub struct Share {
    turn: String,
    hours: i64,
    prompt: bool,
}
pub async fn share(State(s): State<App>, u: User, Json(v): Json<Share>) -> Result {
    if !matches!(v.hours, 1 | 24 | 168) {
        return Err(INVALID);
    }
    let token = id();
    let expires = now() + v.hours * 3600000;
    let _=changed(query("INSERT INTO shared(turn,token,expires,include_prompt) SELECT t.id,$1,$2,$3 FROM turns t JOIN conversations c ON c.id=t.chat WHERE t.id=$4 AND c.owner=$5 AND t.answer<>'' AND NOT EXISTS(SELECT 1 FROM temporary_chats x WHERE x.chat=c.id) ON CONFLICT(turn) DO UPDATE SET token=excluded.token,expires=excluded.expires,include_prompt=excluded.include_prompt").bind(&token).bind(expires).bind(i64::from(v.prompt)).bind(v.turn).bind(u.0).execute(&s.db).await?.rows_affected())?;
    Ok(Json(json!({"token":token,"expires":expires})))
}
pub async fn revoke(State(s): State<App>, u: User, Path(mid): Path<String>) -> Result {
    changed(query("DELETE FROM shared WHERE turn=$1 AND turn IN (SELECT t.id FROM turns t JOIN conversations c ON c.id=t.chat WHERE c.owner=$2)").bind(mid).bind(u.0).execute(&s.db).await?.rows_affected())
}
#[derive(Deserialize)]
pub struct Link {
    token: String,
}
pub async fn read(State(s): State<App>, Json(v): Json<Link>) -> Result {
    let (prompt,answer):(String,String)=sqlx::query_as("SELECT CASE WHEN l.include_prompt=1 THEN t.prompt ELSE '' END,t.answer FROM shared l JOIN turns t ON t.id=l.turn WHERE l.token=$1 AND l.expires>$2").bind(v.token).bind(now()).fetch_one(&s.db).await?;
    Ok(Json(json!({"prompt":prompt,"answer":answer})))
}
pub async fn sessions(State(s): State<App>, u: User) -> Result {
    let rows: Vec<(String, i64)> = sqlx::query_as(
        "SELECT digest,expires FROM sessions WHERE owner=$1 AND expires>$2 ORDER BY expires DESC",
    )
    .bind(u.0)
    .bind(now())
    .fetch_all(&s.db)
    .await?;
    Ok(Json(Value::Array(rows.into_iter().map(|(digest,expires)|json!({"current":digest==u.1,"expires":expires,"id":&digest[..16]})).collect())))
}
pub async fn disconnect(State(s): State<App>, u: User, Json(v): Json<Link>) -> Result {
    if v.token.len() != 16 {
        return Err(INVALID);
    }
    changed(
        query("DELETE FROM sessions WHERE owner=$1 AND digest<>$2 AND substr(digest,1,16)=$3")
            .bind(u.0)
            .bind(u.1)
            .bind(v.token)
            .execute(&s.db)
            .await?
            .rows_affected(),
    )
}
