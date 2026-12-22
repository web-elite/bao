use super::*;
pub async fn cleanup(db: &AnyPool) -> std::result::Result<(), sqlx::Error> {
    query("DELETE FROM conversations WHERE id IN (SELECT chat FROM temporary_chats WHERE expires<=$1)").bind(now()).execute(db).await?;
    query("DELETE FROM shared WHERE expires<=$1")
        .bind(now())
        .execute(db)
        .await?;
    query("DELETE FROM notebooks WHERE kind='draft' AND updated<$1")
        .bind(now() - 7 * 86400000)
        .execute(db)
        .await?;
    Ok(())
}
#[derive(Deserialize)]
pub struct Note {
    item: String,
    body: String,
    #[serde(default)]
    unlock: i64,
    #[serde(default)]
    zone: String,
}
pub async fn list(State(s): State<App>, u: User, Path(kind): Path<String>) -> Result {
    let rows=query("SELECT item,CASE WHEN unlock_at>$1 THEN '' ELSE body END,updated,unlock_at,zone FROM notebooks WHERE owner=$2 AND kind=$3 ORDER BY updated DESC").bind(now()).bind(u.0).bind(kind).fetch_all(&s.db).await?;
    Ok(Json(Value::Array(rows.into_iter().map(|r|json!({"item":r.get::<String,_>(0),"body":r.get::<String,_>(1),"updated":r.get::<i64,_>(2),"unlock":r.get::<i64,_>(3),"zone":r.get::<String,_>(4)})).collect())))
}
pub async fn put(
    State(s): State<App>,
    u: User,
    Path(kind): Path<String>,
    Json(v): Json<Note>,
) -> Result {
    let max = match kind.as_str() {
        "draft" => 6000,
        "journal" => 4000,
        "planner" => 20000,
        "letter" => 1500000,
        _ => return Err(INVALID),
    };
    if !valid(&v.body, max)
        || v.zone.len() > 80
        || (v.item != "new" && Uuid::parse_str(&v.item).is_err())
        || (kind == "letter" && (v.unlock <= now() || v.zone.is_empty()))
        || (kind != "letter" && v.unlock != 0)
    {
        return Err(INVALID);
    }
    let mut tx = s.db.begin().await?;
    if kind == "draft" && v.item != "new" {
        let _:String=query_scalar("SELECT id FROM conversations WHERE owner=$1 AND id=$2 AND NOT EXISTS(SELECT 1 FROM temporary_chats WHERE chat=$2)").bind(&u.0).bind(&v.item).fetch_one(&mut *tx).await?;
    }
    query("UPDATE accounts SET used=used WHERE id=$1")
        .bind(&u.0)
        .execute(&mut *tx)
        .await?;
    let used:i64=query_scalar("SELECT CAST(COALESCE(SUM(length(body)),0) AS BIGINT) FROM notebooks WHERE owner=$1 AND kind=$2 AND item<>$3").bind(&u.0).bind(&kind).bind(&v.item).fetch_one(&mut *tx).await?;
    if used + v.body.len() as i64 > if kind == "letter" { 8000000 } else { 500000 } {
        return Err(BUSY);
    }
    let _=changed(query("INSERT INTO notebooks(owner,kind,item,body,updated,unlock_at,zone) VALUES($1,$2,$3,$4,$5,$6,$7) ON CONFLICT(owner,kind,item) DO UPDATE SET body=excluded.body,updated=excluded.updated WHERE notebooks.kind<>'letter'").bind(u.0).bind(kind).bind(v.item).bind(v.body).bind(now()).bind(v.unlock).bind(v.zone).execute(&mut *tx).await?.rows_affected())?;
    tx.commit().await?;
    ok()
}
pub async fn remove(
    State(s): State<App>,
    u: User,
    Path((kind, item)): Path<(String, String)>,
) -> Result {
    query("DELETE FROM notebooks WHERE owner=$1 AND kind=$2 AND item=$3")
        .bind(u.0)
        .bind(kind)
        .bind(item)
        .execute(&s.db)
        .await?;
    ok()
}
