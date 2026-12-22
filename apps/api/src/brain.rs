use super::*;

#[derive(Clone, Serialize, Deserialize)]
#[serde(default, deny_unknown_fields)]
pub struct Rules {
    pub group: String,
    pub order: u16,
    pub icon: String,
    pub color: String,
    pub vision: bool,
    pub files: bool,
    pub plus: bool,
    pub healthy: bool,
    pub speed: u16,
    pub priorities: [u8; 5],
    pub daily: u32,
    pub monthly: u32,
    pub daily_cents: u32,
    pub monthly_cents: u32,
}
impl Default for Rules {
    fn default() -> Self {
        Self {
            group: String::new(),
            order: 100,
            icon: String::new(),
            color: "#7272bf".into(),
            vision: true,
            files: false,
            plus: false,
            healthy: true,
            speed: 0,
            priorities: [0; 5],
            daily: 0,
            monthly: 0,
            daily_cents: 0,
            monthly_cents: 0,
        }
    }
}
impl Rules {
    pub fn validate(&self) -> Result<()> {
        if self.group.chars().count() > 40
            || self.icon.chars().count() > 6
            || self.color.len() != 7
            || !self.color.starts_with('#')
            || !self.color[1..].bytes().all(|c| c.is_ascii_hexdigit())
            || self.priorities.iter().any(|&v| v > 2)
        {
            return Err(INVALID);
        }
        Ok(())
    }
}
fn intent(text: &str, image: bool) -> usize {
    let lower = text.to_lowercase();
    if image {
        return 3;
    }
    for (index, terms) in [
        (
            2,
            &[
                "کدنویسی",
                "برنامه‌نویسی",
                "کد ",
                "python",
                "javascript",
                "rust",
                "sql",
                "debug",
                "function ",
                "typescript",
            ][..],
        ),
        (
            4,
            &[
                "درد دل",
                "ناراحت",
                "دلگیر",
                "نگران",
                "تنها",
                "فقط گوش",
                "sad",
                "lonely",
                "anxious",
            ],
        ),
        (
            1,
            &[
                "انتخاب",
                "تصمیم",
                "مقایسه",
                "دوراهی",
                "بین ",
                "choose",
                "compare",
                "decide",
            ],
        ),
    ] {
        if terms.iter().any(|v| lower.contains(v)) {
            return index;
        }
    }
    0
}

type Tx<'a> = sqlx::Transaction<'a, sqlx::Any>;
pub struct Request<'a> {
    pub user: &'a str,
    pub model: &'a str,
    pub prompt: &'a str,
    pub image: bool,
    pub file: bool,
    pub key: &'a str,
    pub tokens: i64,
}
pub async fn select(tx: &mut Tx<'_>, route: &shop::Route, req: Request<'_>) -> Result<String> {
    let auto = req.model == "@bao";
    let task = intent(req.prompt, req.image);
    let paid: i64 = query_scalar("SELECT COUNT(*) FROM balances WHERE owner=$1 AND paid>$2")
        .bind(req.user)
        .bind(now())
        .fetch_one(&mut **tx)
        .await?;
    let mut options = route
        .models
        .iter()
        .filter(|id| auto || id.as_str() == req.model)
        .collect::<Vec<_>>();
    let default = Rules::default();
    let rule = |id: &String| route.settings.get(id).map(|p| &p.rules).unwrap_or(&default);
    options.sort_by_key(|id| {
        let r = rule(id);
        (
            match r.priorities[task] {
                1 => 0,
                2 => 1,
                _ => 2,
            },
            r.order,
            if r.speed == 0 { u16::MAX } else { r.speed },
        )
    });
    let mut error = Error(422, "no_model");
    for id in options {
        let r = rule(id);
        if !r.healthy || (req.image && !r.vision) || (req.file && !r.files) || (r.plus && paid == 0)
        {
            continue;
        }
        // Serialize reservations for this model across API instances.
        query("INSERT INTO route_locks(model_id) VALUES($1) ON CONFLICT(model_id) DO UPDATE SET model_id=excluded.model_id").bind(id).execute(&mut **tx).await?;
        let rates: Option<(i64, i64)> = sqlx::query_as(
            "SELECT incoming,outgoing FROM model_rates WHERE model_id=$1 AND source=$2",
        )
        .bind(id)
        .bind(&route.url)
        .fetch_optional(&mut **tx)
        .await?;
        let reserve = rates
            .map(|(i, o)| (i * 100_000 + o * req.tokens + 999) / 1000)
            .unwrap_or(-1);
        let start = now();
        let mut blocked = false;
        let mut warning = false;
        for (days, count, price) in [
            (1_i64, r.daily, r.daily_cents),
            (30, r.monthly, r.monthly_cents),
        ] {
            if count == 0 && price == 0 {
                continue;
            }
            let (n,cost,missing):(i64,i64,i64)=sqlx::query_as("SELECT COUNT(*),CAST(COALESCE(SUM(CASE WHEN u.reported>=0 THEN u.reported WHEN u.estimated>=0 THEN u.estimated ELSE COALESCE(t.reserve,0) END),0) AS BIGINT),COUNT(CASE WHEN u.reported<0 AND u.estimated<0 AND COALESCE(t.reserve,-1)<0 THEN 1 END) FROM model_usage u LEFT JOIN route_trace t ON t.attempt=u.attempt WHERE u.model_id=$1 AND u.started>$2")
 .bind(id).bind(start-days*86400000).fetch_one(&mut **tx).await?;
            let cap = i64::from(price) * 10000000;
            blocked |= (count > 0 && n >= i64::from(count))
                || (price > 0 && (missing > 0 || reserve < 0 || cost + reserve > cap));
            warning |= (count > 0 && (n + 1) * 10 >= i64::from(count) * 8)
                || (price > 0 && cost + reserve >= cap * 8 / 10);
        }
        if blocked {
            error = Error(429, "model_budget");
            continue;
        }
        let reason = if auto {
            ["daily", "decision", "code", "image", "support"][task]
        } else {
            "manual"
        };
        query("INSERT INTO route_trace(attempt,reason,reserve,warning) VALUES($1,$2,$3,$4)")
            .bind(req.key)
            .bind(reason)
            .bind(reserve)
            .bind(i64::from(warning))
            .execute(&mut **tx)
            .await?;
        query("INSERT INTO plan_usage(attempt,plan) VALUES($1,$2)")
            .bind(req.key)
            .bind(if paid > 0 { "plus" } else { "free" })
            .execute(&mut **tx)
            .await?;
        return Ok(id.clone());
    }
    Err(error)
}

pub async fn report(State(s): State<App>, headers: HeaderMap) -> Result {
    integrations::admin(&s, &headers)?;
    let rows=query("SELECT u.model_id,u.started,t.reason,t.warning,t.duration,t.success,u.reported,u.estimated FROM route_trace t JOIN model_usage u ON u.attempt=t.attempt ORDER BY u.started DESC LIMIT 100").fetch_all(&s.db).await?;
    Ok(Json(Value::Array(rows.into_iter().map(|r|json!({"model":r.get::<String,_>(0),"started":r.get::<i64,_>(1),"reason":r.get::<String,_>(2),"warning":r.get::<i64,_>(3),"ms":r.get::<i64,_>(4),"success":r.get::<i64,_>(5),"cost":r.get::<i64,_>(6).max(r.get::<i64,_>(7))})).collect())))
}
#[test]
fn task_priority() {
    assert_eq!(intent("سلام", false), 0);
    assert_eq!(intent("بین دو انتخاب", false), 1);
    assert_eq!(intent("Python", false), 2);
    assert_eq!(intent("python", true), 3);
    assert_eq!(intent("فقط گوش بده", false), 4);
}
