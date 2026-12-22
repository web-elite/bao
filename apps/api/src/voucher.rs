use super::*;
#[derive(Deserialize)]
pub struct Offer {
    days: i64,
    percent: i64,
}
pub async fn issue(State(s): State<App>, h: HeaderMap, Json(v): Json<Offer>) -> Result {
    integrations::admin(&s, &h)?;
    if !((v.days == 0 && (1..=99).contains(&v.percent))
        || (v.percent == 0 && (1..=3650).contains(&v.days)))
    {
        return Err(INVALID);
    }
    let code = id();
    query("INSERT INTO vouchers(digest,days,percent,expires) VALUES($1,$2,$3,$4)")
        .bind(auth::digest_of(&code))
        .bind(v.days)
        .bind(v.percent)
        .bind(now() + 30 * 86400000)
        .execute(&s.db)
        .await?;
    Ok(Json(json!({"code":code})))
}
#[derive(Deserialize)]
pub struct Apply {
    code: String,
}
pub async fn redeem(State(s): State<App>, u: User, Json(v): Json<Apply>) -> Result {
    s.rate(format!("redeem{}", u.0), 5)?;
    let digest = auth::digest_of(v.code.trim());
    let mut tx = s.db.begin().await?;
    let (days, percent): (i64, i64) = sqlx::query_as(
        "DELETE FROM vouchers WHERE digest=$1 AND expires>$2 RETURNING days,percent",
    )
    .bind(digest)
    .bind(now())
    .fetch_optional(&mut *tx)
    .await?
    .ok_or(INVALID)?;
    if days > 0 {
        extend(&mut tx, &u.0, days).await?
    } else {
        if query("INSERT INTO discounts(owner,percent) VALUES($1,$2) ON CONFLICT(owner) DO NOTHING")
            .bind(u.0)
            .bind(percent)
            .execute(&mut *tx)
            .await?
            .rows_affected()
            == 0
        {
            return Err(Error(409, "conflict"));
        }
    }
    tx.commit().await?;
    Ok(Json(json!({"days":days,"percent":percent})))
}
pub async fn extend(tx: &mut sqlx::Transaction<'_, sqlx::Any>, uid: &str, days: i64) -> Result<()> {
    let t = now();
    query("INSERT INTO balances(owner,paid) VALUES($1,$2) ON CONFLICT(owner) DO UPDATE SET paid=CASE WHEN balances.paid>$3 THEN balances.paid+$4 ELSE excluded.paid END").bind(uid).bind(t+days*86400000).bind(t).bind(days*86400000).execute(&mut **tx).await?;
    Ok(())
}
pub async fn margin(State(s): State<App>, headers: HeaderMap) -> Result {
    integrations::admin(&s, &headers)?;
    let start = now() - 30 * 86400000;
    let revenue:i64=query_scalar("SELECT CAST(COALESCE(SUM(price),0) AS BIGINT) FROM purchases WHERE item='plus' AND status='approved' AND created>=$1").bind(start).fetch_one(&s.db).await?;
    let costs:Vec<(String,i64,i64)>=sqlx::query_as("SELECT p.plan,CAST(SUM(CASE WHEN u.reported>=0 THEN u.reported WHEN u.estimated>=0 THEN u.estimated ELSE 0 END) AS BIGINT),COUNT(CASE WHEN u.reported<0 AND u.estimated<0 THEN 1 END) FROM plan_usage p JOIN model_usage u ON u.attempt=p.attempt WHERE u.started>=$1 GROUP BY p.plan").bind(start).fetch_all(&s.db).await?;
    Ok(Json(json!({"revenue":revenue,"costs":costs})))
}
