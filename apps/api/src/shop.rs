use super::*;
pub struct Route {
    pub url: String,
    pub key: String,
    pub models: Vec<String>,
    pub omni: bool,
    pub settings: HashMap<String, models::Preference>,
}
pub async fn route(s: &App) -> Result<Route> {
    let c = integrations::load(s, "omni").await?;
    let mut route = if c.enabled {
        Route {
            settings: HashMap::new(),
            models: provider::discover(s, &c, false).await.unwrap_or_default(),
            url: c.redirect,
            key: c.secret,

            omni: true,
        }
    } else {
        Route {
            settings: HashMap::new(),
            url: s.url.clone(),
            key: s.key.clone(),
            models: s.models.clone(),
            omni: false,
        }
    };
    route.settings = models::preferences(s, &route.url, &route.models).await?;
    route
        .models
        .retain(|id| route.settings.get(id).is_none_or(|p| p.enabled));
    route.settings.retain(|_, p| p.enabled);
    route
        .models
        .sort_by_key(|m| route.settings.get(m).map(|p| p.rules.order).unwrap_or(100));
    Ok(route)
}
#[derive(Serialize, Deserialize)]
pub struct Catalog {
    hat: i64,
    scarf: i64,
    plus: i64,
    days: i64,
    pub minutes: i64,
    #[serde(default = "default_tokens")]
    pub tokens: i64,
    payment: String,
    #[serde(default = "unlimited")]
    hat_stock: i64,
    #[serde(default = "unlimited")]
    scarf_stock: i64,
}
fn unlimited() -> i64 {
    -1
}
fn default_tokens() -> i64 {
    2048
}
pub async fn config(s: &App) -> Result<Catalog> {
    let row: Option<String> = query_scalar("SELECT config FROM shop_config WHERE id='shop'")
        .fetch_optional(&s.db)
        .await?;
    match row {
        Some(v) => serde_json::from_str(&v).map_err(|_| INVALID),
        None => Ok(Catalog {
            hat: 49000,
            scarf: 39000,
            plus: 149000,
            days: 30,
            minutes: 60,
            tokens: default_tokens(),
            payment: String::new(),
            hat_stock: -1,
            scarf_stock: -1,
        }),
    }
}
fn today() -> i64 {
    (now() + 12600000) / 86400000
}
fn elapsed(day: i64, spent: i64, last: i64, t: i64) -> i64 {
    if today() == day {
        spent + (t - last).clamp(0, 60000)
    } else {
        0
    }
}
pub async fn charge(
    tx: &mut sqlx::Transaction<'_, sqlx::Any>,
    uid: &str,
    minutes: i64,
) -> Result<()> {
    query("INSERT INTO balances(owner) VALUES($1) ON CONFLICT(owner) DO UPDATE SET owner=excluded.owner").bind(uid).execute(&mut **tx).await?;
    let (paid, day, spent, last): (i64, i64, i64, i64) =
        sqlx::query_as("SELECT paid,day,spent,last FROM balances WHERE owner=$1")
            .bind(uid)
            .fetch_one(&mut **tx)
            .await?;
    let t = now();
    if paid > t {
        return Ok(());
    }
    let usage = elapsed(day, spent, last, t);
    if usage >= minutes * 60000 {
        return Err(Error(429, "free_time_over"));
    }
    query("UPDATE balances SET day=$1,spent=$2,last=$3 WHERE owner=$4")
        .bind(today())
        .bind(usage)
        .bind(t)
        .bind(uid)
        .execute(&mut **tx)
        .await?;
    Ok(())
}
pub async fn owned(s: &App, uid: &str, item: &str) -> Result<bool> {
    if !matches!(item, "hat" | "scarf") {
        return Ok(false);
    }
    Ok(
        query("SELECT id FROM purchases WHERE owner=$1 AND item=$2 AND status='approved'")
            .bind(uid)
            .bind(item)
            .fetch_optional(&s.db)
            .await?
            .is_some(),
    )
}
pub async fn view(State(s): State<App>, u: User) -> Result {
    let mut c = config(&s).await?;
    let discount: i64 = query_scalar("SELECT percent FROM discounts WHERE owner=$1")
        .bind(&u.0)
        .fetch_optional(&s.db)
        .await?
        .unwrap_or_default();
    c.plus = (c.plus * (100 - discount) / 100).max(1);
    let sales:Vec<(String,i64)>=sqlx::query_as("SELECT item,COUNT(*) FROM purchases WHERE item IN ('hat','scarf') AND status IN ('approved','pending') GROUP BY item").fetch_all(&s.db).await?;
    for (item, n) in sales {
        let stock = if item == "hat" {
            &mut c.hat_stock
        } else {
            &mut c.scarf_stock
        };
        if *stock >= 0 {
            *stock = (*stock - n).max(0)
        }
    }
    let (paid, day, spent, last): (i64, i64, i64, i64) =
        sqlx::query_as("SELECT paid,day,spent,last FROM balances WHERE owner=$1")
            .bind(&u.0)
            .fetch_optional(&s.db)
            .await?
            .unwrap_or_default();
    let orders:Vec<_>=query("SELECT item,status,price,created,reference FROM purchases WHERE owner=$1 ORDER BY created DESC LIMIT 50").bind(&u.0).fetch_all(&s.db).await?.into_iter().map(|r|json!({"item":r.get::<String,_>(0),"status":r.get::<String,_>(1),"price":r.get::<i64,_>(2),"created":r.get::<i64,_>(3),"reference":r.get::<String,_>(4)})).collect();
    Ok(Json(
        json!({"discount":discount,"config":c,"paid":paid,"remaining":(c.minutes-elapsed(day,spent,last,now())/60000).max(0),"orders":orders,"hat":owned(&s,&u.0,"hat").await?,"scarf":owned(&s,&u.0,"scarf").await?}),
    ))
}
pub async fn order(State(s): State<App>, u: User, Json(v): Json<Value>) -> Result {
    let c = config(&s).await?;
    let item = v["item"].as_str().ok_or(INVALID)?;
    let mut price = match item {
        "hat" => c.hat,
        "scarf" => c.scarf,
        "plus" => c.plus,
        _ => return Err(INVALID),
    };
    if owned(&s, &u.0, item).await? {
        return Err(INVALID);
    }
    let mut tx = s.db.begin().await?;
    if item != "plus" {
        let config: String =
            query_scalar("UPDATE shop_config SET config=config WHERE id='shop' RETURNING config")
                .fetch_one(&mut *tx)
                .await?;
        let current: Catalog = serde_json::from_str(&config).map_err(|_| INVALID)?;
        let (stock, current_price) = if item == "hat" {
            (current.hat_stock, current.hat)
        } else {
            (current.scarf_stock, current.scarf)
        };
        let (sold,duplicate):(i64,i64)=sqlx::query_as("SELECT COUNT(*),COUNT(CASE WHEN owner=$1 THEN 1 END) FROM purchases WHERE item=$2 AND status IN ('approved','pending')").bind(&u.0).bind(item).fetch_one(&mut *tx).await?;
        if duplicate > 0
            || price != current_price
            || current.payment.trim().is_empty()
            || (stock >= 0 && stock <= sold)
        {
            return Err(Error(409, "out_of_stock"));
        }
    }
    if item == "plus" {
        let discount: i64 = query_scalar("DELETE FROM discounts WHERE owner=$1 RETURNING percent")
            .bind(&u.0)
            .fetch_optional(&mut *tx)
            .await?
            .unwrap_or_default();
        price = (price * (100 - discount) / 100).max(1);
    }
    if c.payment.trim().is_empty() || v["price"] != price || v["days"] != c.days {
        return Err(INVALID);
    }
    let reference = v["reference"]
        .as_str()
        .filter(|x| valid(x, 100))
        .ok_or(INVALID)?;
    query("INSERT INTO purchases VALUES($1,$2,$3,$4,$5,$6,'pending',$7)")
        .bind(id())
        .bind(u.0)
        .bind(item)
        .bind(price)
        .bind(c.days)
        .bind(reference)
        .bind(now())
        .execute(&mut *tx)
        .await?;
    tx.commit().await?;
    ok()
}
pub async fn dashboard(State(s): State<App>, headers: HeaderMap) -> Result {
    integrations::admin(&s, &headers)?;
    let users:Vec<_>=query("SELECT a.id,a.username,COALESCE(b.tokens,0),COALESCE(b.paid,0),a.settings, (SELECT count(*) FROM records r WHERE r.owner=a.id AND kind='memory') FROM accounts a LEFT JOIN balances b ON b.owner=a.id ORDER BY username").fetch_all(&s.db).await?.into_iter().map(|r|json!({"id":r.get::<String,_>(0),"name":r.get::<String,_>(1),"tokens":r.get::<i64,_>(2),"paid":r.get::<i64,_>(3),"memory":serde_json::from_str::<Value>(&r.get::<String,_>(4)).unwrap_or_default()["memory"],"notes":r.get::<i64,_>(5)})).collect();
    let orders:Vec<_>=query("SELECT p.id,a.username,item,price,reference,days FROM purchases p JOIN accounts a ON p.owner=a.id WHERE status='pending' ORDER BY created").fetch_all(&s.db).await?.into_iter().map(|r|json!({"id":r.get::<String,_>(0),"name":r.get::<String,_>(1),"item":r.get::<String,_>(2),"price":r.get::<i64,_>(3),"reference":r.get::<String,_>(4),"days":r.get::<i64,_>(5)})).collect();
    Ok(Json(
        json!({"config":config(&s).await?,"users":users,"orders":orders}),
    ))
}
pub async fn manage(State(s): State<App>, headers: HeaderMap, Json(v): Json<Value>) -> Result {
    integrations::admin(&s, &headers)?;
    if let Some(value) = v.get("config") {
        let c: Catalog = serde_json::from_value(value.clone()).map_err(|_| INVALID)?;
        if !(-1..=999999999).contains(&c.hat_stock)
            || !(-1..=999999999).contains(&c.scarf_stock)
            || !(64..=16384).contains(&c.tokens)
            || !(1..=1440).contains(&c.minutes)
            || !(1..=3650).contains(&c.days)
            || c.payment.len() > 4000
            || [c.hat, c.scarf, c.plus]
                .iter()
                .any(|x| !(1..=999999999).contains(x))
        {
            return Err(INVALID);
        }
        query("INSERT INTO shop_config VALUES('shop',$1) ON CONFLICT(id) DO UPDATE SET config=excluded.config").bind(json!(c).to_string()).execute(&s.db).await?;
        return ok();
    }
    let id = v["id"].as_str().ok_or(INVALID)?;
    if v["action"] == "memory" {
        let mut p = data::prefs(&s, id).await?;
        p.memory = v["enabled"].as_bool().ok_or(INVALID)?;
        query("UPDATE accounts SET settings=$1 WHERE id=$2")
            .bind(json!(p).to_string())
            .bind(id)
            .execute(&s.db)
            .await?;
        return ok();
    }
    let approved = v["approve"].as_bool().ok_or(INVALID)?;
    let mut tx = s.db.begin().await?;
    let (uid, item, days): (String, String, i64) = sqlx::query_as(
        "UPDATE purchases SET status=$1 WHERE id=$2 AND status='pending' RETURNING owner,item,days",
    )
    .bind(if approved { "approved" } else { "rejected" })
    .bind(id)
    .fetch_one(&mut *tx)
    .await?;
    if approved && item == "plus" {
        voucher::extend(&mut tx, &uid, days).await?;
    }
    tx.commit().await?;
    ok()
}
#[cfg(test)]
mod tests {
    use super::*;
    #[test]
    fn active_time() {
        let d = today();
        assert_eq!(elapsed(d, 0, 100, 30100), 30000);
        assert_eq!(elapsed(d, 30000, 30100, 3000000), 90000);
        assert_eq!(elapsed(d - 1, 3600000, 1, 100), 0);
        assert_eq!(elapsed(d, 3540000, 1000, 61000), 3600000);
    }
}
