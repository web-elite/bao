use super::*;
use axum::extract::ConnectInfo;
use base64::{Engine, engine::general_purpose::URL_SAFE_NO_PAD as URL64};
use integrations::Config;
use ring::{
    digest, hmac,
    rand::{SecureRandom, SystemRandom},
};
use std::net::SocketAddr;

const EXPIRED: Error = Error(400, "verification_failed");
const UPSTREAM: Error = Error(502, "login_provider_failed");
const SMS_URL: &str = "https://rest.payamak-panel.com/api/SendSMS";
const TOKEN_URL: &str = "https://oauth2.googleapis.com/token";
const PROFILE_URL: &str = "https://openidconnect.googleapis.com/v1/userinfo";
type Peer = ConnectInfo<SocketAddr>;

struct Otp {
    key: hmac::Key,
    tag: hmac::Tag,
    attempts: u8,
    sent: i64,
}
struct Pending<T> {
    expires: i64,
    value: T,
}
type Tickets<T> = Mutex<HashMap<String, Pending<T>>>;
#[derive(Default)]
pub struct Challenges {
    codes: Mutex<HashMap<String, Otp>>,
    admin_sessions: Tickets<()>,
    states: Tickets<(String, String)>,
    enrollment: Tickets<(&'static str, String)>,
}
fn insert<T>(map: &Tickets<T>, value: T) -> String {
    let ticket = format!("{}{}", id(), id());
    let mut m = map.lock().unwrap();
    m.retain(|_, v| v.expires > now());
    m.insert(
        ticket.clone(),
        Pending {
            expires: now() + 600_000,
            value,
        },
    );
    ticket
}
fn consume<T>(map: &Tickets<T>, ticket: &str) -> Result<T> {
    map.lock()
        .unwrap()
        .remove(ticket)
        .filter(|v| v.expires > now())
        .map(|v| v.value)
        .ok_or(EXPIRED)
}
impl Challenges {
    pub fn operator(&self, token: &str) -> bool {
        let mut sessions = self.admin_sessions.lock().unwrap();
        sessions.retain(|_, v| v.expires > now());
        sessions.contains_key(token)
    }
    fn verify_admin(&self, code: &str) -> Result<String> {
        self.check("admin", code)?;
        Ok(insert(&self.admin_sessions, ()))
    }
    pub fn enroll(&self, ticket: &str) -> Result<(&'static str, String)> {
        consume(&self.enrollment, ticket)
    }
    fn generate(&self, phone: &str) -> Result<String> {
        let mut codes = self.codes.lock().unwrap();
        codes.retain(|_, v| v.sent + 120_000 > now());
        if codes.get(phone).is_some_and(|v| v.sent + 60_000 > now()) {
            return Err(BUSY);
        }
        let rng = SystemRandom::new();
        let mut bytes = [0; 4];
        rng.fill(&mut bytes).map_err(|_| UPSTREAM)?;
        let code = format!("{:06}", u32::from_be_bytes(bytes) % 1_000_000);
        let key = hmac::Key::generate(hmac::HMAC_SHA256, &rng).map_err(|_| UPSTREAM)?;
        let tag = hmac::sign(&key, code.as_bytes());
        codes.insert(
            phone.to_owned(),
            Otp {
                key,
                tag,
                attempts: 0,
                sent: now(),
            },
        );
        Ok(code)
    }
    fn check(&self, phone: &str, code: &str) -> Result<()> {
        let mut codes = self.codes.lock().unwrap();
        let otp = codes.get_mut(phone).ok_or(EXPIRED)?;
        if otp.attempts >= 5 || otp.sent + 120_000 <= now() {
            return Err(EXPIRED);
        }
        otp.attempts += 1;
        hmac::verify(&otp.key, digits(code).as_bytes(), otp.tag.as_ref()).map_err(|_| EXPIRED)?;
        codes.remove(phone);
        Ok(())
    }
}
fn digits(s: &str) -> String {
    s.trim()
        .chars()
        .map(|c| match c {
            '۰'..='۹' => char::from(b'0' + (c as u32 - '۰' as u32) as u8),
            '٠'..='٩' => char::from(b'0' + (c as u32 - '٠' as u32) as u8),
            _ => c,
        })
        .collect()
}
fn normalize(input: &str) -> Result<String> {
    let s = digits(input).replace([' ', '-'], "");
    let n = s
        .strip_prefix("+98")
        .or_else(|| s.strip_prefix("0098"))
        .or_else(|| s.strip_prefix('0'))
        .unwrap_or(&s);
    if n.len() != 10 || !n.starts_with('9') || !n.bytes().all(|d| d.is_ascii_digit()) {
        return Err(INVALID);
    }
    Ok(format!("0{n}"))
}
fn guard(s: &App, headers: &HeaderMap, peer: Peer, action: &str, limit: u32) -> Result<()> {
    if !headers.contains_key("x-bao") {
        return Err(AUTH);
    }
    s.rate(format!("{action}:{}", peer.0.ip()), limit)
}
async fn account(s: &App, provider: &'static str, subject: String) -> Result<Response> {
    let mut tx = s.db.begin().await?;
    let owner: Option<String> =
        query_scalar("SELECT owner FROM identities WHERE provider=$1 AND subject=$2")
            .bind(provider)
            .bind(&subject)
            .fetch_optional(&mut *tx)
            .await?;
    if let Some(uid) = owner {
        return auth::issue(s, uid, tx).await;
    }
    let ticket = insert(&s.challenges.enrollment, (provider, subject));
    Ok(Json(json!({"enrollment":ticket})).into_response())
}
async fn fetch(req: reqwest::RequestBuilder) -> Result<Value> {
    req.timeout(Duration::from_secs(14))
        .send()
        .await
        .and_then(|r| r.error_for_status())
        .map_err(|_| UPSTREAM)?
        .json()
        .await
        .map_err(|_| UPSTREAM)
}
#[derive(Deserialize)]
pub struct Phone {
    phone: String,
    #[serde(default)]
    code: String,
}
async fn deliver(
    client: &reqwest::Client,
    base: &str,
    cfg: &Config,
    phone: &str,
    code: &str,
) -> Result<()> {
    let text = format!("کد ورود بائو {code}\nاعتبار ۲ دقیقه");
    let mut form = vec![
        ("username", cfg.login.as_str()),
        ("password", cfg.secret.as_str()),
        ("to", phone),
    ];
    let method = if cfg.template.is_empty() {
        form.extend([
            ("text", text.as_str()),
            ("from", cfg.sender.as_str()),
            ("isFlash", "false"),
        ]);
        "SendSMS"
    } else {
        form.extend([("text", code), ("bodyId", cfg.template.as_str())]);
        "BaseServiceNumber"
    };
    let reply = fetch(client.post(format!("{base}/{method}")).form(&form)).await?;
    let accepted = |v: &Value| v.as_u64().or_else(|| v.as_str()?.parse().ok());
    if accepted(&reply["RetStatus"]) != Some(1) || accepted(&reply["Value"]).unwrap_or(0) == 0 {
        return Err(UPSTREAM);
    }
    Ok(())
}
pub async fn send(
    State(s): State<App>,
    peer: Peer,
    headers: HeaderMap,
    Json(input): Json<Phone>,
) -> Result {
    guard(&s, &headers, peer, "sms-send", 5)?;
    let phone = normalize(&input.phone)?;
    let cfg = integrations::active(&s, "sms").await?;
    let code = s.challenges.generate(&phone)?;
    if let Err(e) = deliver(&s.client, SMS_URL, &cfg, &phone, &code).await {
        s.challenges.codes.lock().unwrap().remove(&phone);
        return Err(e);
    }
    ok()
}
pub async fn verify(
    State(s): State<App>,
    peer: Peer,
    headers: HeaderMap,
    Json(input): Json<Phone>,
) -> Result<Response> {
    guard(&s, &headers, peer, "sms-check", 20)?;
    let phone = normalize(&input.phone)?;
    integrations::active(&s, "sms").await?;
    s.challenges.check(&phone, &input.code)?;
    account(&s, "sms", phone).await
}

pub async fn start(State(s): State<App>, peer: Peer, headers: HeaderMap) -> Result {
    guard(&s, &headers, peer, "google-start", 20)?;
    let cfg = integrations::active(&s, "google").await?;
    if headers.get("origin").and_then(|h| h.to_str().ok())
        != cfg.redirect.strip_suffix("/auth/google/callback")
    {
        return Err(INVALID);
    }
    let verifier = format!("{}{}", id(), id());
    let challenge = URL64.encode(digest::digest(&digest::SHA256, verifier.as_bytes()));
    let state = insert(&s.challenges.states, (verifier, cfg.login.clone()));
    let url = reqwest::Url::parse_with_params(
        "https://accounts.google.com/o/oauth2/v2/auth",
        [
            ("client_id", cfg.login.as_str()),
            ("redirect_uri", &cfg.redirect),
            ("scope", "openid email"),
            ("response_type", "code"),
            ("state", &state),
            ("code_challenge", &challenge),
            ("code_challenge_method", "S256"),
        ],
    )
    .map_err(|_| INVALID)?;
    Ok(Json(json!({"url":url.as_str(),"state":state})))
}
#[derive(Deserialize)]
pub struct Callback {
    state: String,
    code: String,
}
async fn google_subject(
    client: &reqwest::Client,
    cfg: &Config,
    verifier: &str,
    code: &str,
    token_url: &str,
    profile_url: &str,
) -> Result<String> {
    let token = fetch(client.post(token_url).form(&[
        ("client_id", cfg.login.as_str()),
        ("client_secret", &cfg.secret),
        ("grant_type", "authorization_code"),
        ("code", code),
        ("redirect_uri", &cfg.redirect),
        ("code_verifier", verifier),
    ]))
    .await?;
    let access = token["access_token"]
        .as_str()
        .filter(|v| valid(v, 4096))
        .ok_or(UPSTREAM)?;
    let profile = fetch(client.get(profile_url).bearer_auth(access)).await?;
    if profile["email_verified"] != true {
        return Err(EXPIRED);
    }
    profile["sub"]
        .as_str()
        .filter(|v| valid(v, 255))
        .map(String::from)
        .ok_or(EXPIRED)
}
pub async fn finish(
    State(s): State<App>,
    peer: Peer,
    headers: HeaderMap,
    Json(input): Json<Callback>,
) -> Result<Response> {
    guard(&s, &headers, peer, "google-finish", 20)?;
    let (verifier, login) = consume(&s.challenges.states, &input.state)?;
    let cfg = integrations::active(&s, "google").await?;
    if cfg.login != login || !valid(&input.code, 4096) {
        return Err(EXPIRED);
    }
    let sub = google_subject(
        &s.client,
        &cfg,
        &verifier,
        &input.code,
        TOKEN_URL,
        PROFILE_URL,
    )
    .await?;
    account(&s, "google", sub).await
}
pub fn admin_phone() -> Option<String> {
    env::var("BAO_ADMIN_PHONE").ok().filter(|v| !v.is_empty())
}
pub async fn admin_login(State(s): State<App>, h: HeaderMap, Json(input): Json<Value>) -> Result {
    integrations::primary(&s, &h)?;
    s.rate("admin-second-factor".into(), 8)?;
    let phone = normalize(&admin_phone().ok_or(AUTH)?)?;
    if let Some(code) = input["code"].as_str() {
        let token = s.challenges.verify_admin(code)?;
        return Ok(Json(json!({"token":token})));
    }
    let cfg = integrations::active(&s, "sms").await?;
    let code = s.challenges.generate("admin")?;
    if let Err(e) = deliver(&s.client, SMS_URL, &cfg, &phone, &code).await {
        s.challenges.codes.lock().unwrap().remove("admin");
        return Err(e);
    }
    ok()
}
pub async fn admin_logout(State(s): State<App>, h: HeaderMap) -> Result {
    let key = h
        .get("x-bao-admin")
        .and_then(|v| v.to_str().ok())
        .ok_or(AUTH)?;
    s.challenges.admin_sessions.lock().unwrap().remove(key);
    ok()
}

#[cfg(test)]
mod tests {
    use super::*;
    #[tokio::test]
    async fn verified_phone_registration_and_returning_sign_in() {
        sqlx::any::install_default_drivers();
        let db = sqlx::any::AnyPoolOptions::new()
            .max_connections(1)
            .connect("sqlite::memory:")
            .await
            .unwrap();
        sqlx::raw_sql(include_str!("schema.sql"))
            .execute(&db)
            .await
            .unwrap();
        let s = Arc::new(Server {
            db,
            client: reqwest::Client::new(),
            url: String::new(),
            key: String::new(),
            models: vec![],
            limit: 1,
            rates: Default::default(),
            secure: false,
            admin_token: id(),
            settings_key: None,
            discovery: Default::default(),
            challenges: Default::default(),
        });
        let phone = "09123456789".to_string();
        let response = account(&s, "sms", phone.clone()).await.unwrap();
        let bytes = axum::body::to_bytes(response.into_body(), 1024)
            .await
            .unwrap();
        let info: Value = serde_json::from_slice(&bytes).unwrap();
        assert!(info["enrollment"].is_string());
        let c = serde_json::from_value(
            json!({"username":id(),"password":id(),"enrollment":info["enrollment"]}),
        )
        .unwrap();
        let mut headers = HeaderMap::new();
        headers.insert("x-bao", "1".parse().unwrap());
        let registration = auth::login(
            State(s.clone()),
            Path("register".into()),
            ConnectInfo("127.0.0.1:8000".parse().unwrap()),
            headers,
            Json(c),
        )
        .await
        .unwrap();
        assert!(registration.headers().contains_key(header::SET_COOKIE));
        let sign_in = account(&s, "sms", phone.clone()).await.unwrap();
        assert!(sign_in.headers().contains_key(header::SET_COOKIE));
        assert_ne!(
            registration.headers()[header::SET_COOKIE],
            sign_in.headers()[header::SET_COOKIE]
        );
        let count: i64 = query_scalar("SELECT COUNT(DISTINCT owner) FROM sessions")
            .fetch_one(&s.db)
            .await
            .unwrap();
        assert_eq!(count, 1);
        assert!(
            !account(&s, "google", phone)
                .await
                .unwrap()
                .headers()
                .contains_key(header::SET_COOKIE)
        );
    }
    #[test]
    fn admin_session_is_separate_and_revocable() {
        let c = Challenges::default();
        let code = c.generate("admin").unwrap();
        assert!(c.check("09123456789", &code).is_err());
        let token = c.verify_admin(&code).unwrap();
        assert!(c.verify_admin(&code).is_err());
        assert!(c.operator(&token));
        consume(&c.admin_sessions, &token).unwrap();
        assert!(!c.operator(&token));
    }
    #[test]
    fn one_use_and_limits() {
        let c = Challenges::default();
        let phone = normalize("+98 ۹۱۲-۳۴۵۶۷۸۹").unwrap();
        assert_eq!(phone, "09123456789");
        assert!(normalize("091٢٣45xyz").is_err());
        let code = c.generate(&phone).unwrap();
        assert!(c.generate(&phone).is_err());
        assert!(c.check("other", &code).is_err());
        c.check(&phone, &code).unwrap();
        assert!(c.check(&phone, &code).is_err());
        let code = c.generate(&phone).unwrap();
        for _ in 0..5 {
            assert!(c.check(&phone, "").is_err())
        }
        assert!(c.check(&phone, &code).is_err());
        let t = insert(&c.enrollment, ("sms", phone.clone()));
        assert_eq!(c.enroll(&t).unwrap().1, phone);
        assert!(c.enroll(&t).is_err());
    }
    #[tokio::test]
    async fn provider_contracts() {
        use axum::Form;
        async fn sms(Form(f): Form<HashMap<String, String>>) -> Json<Value> {
            assert_eq!(f["password"], "test");
            assert_eq!(f["to"], "09123456789");
            if f.contains_key("bodyId") {
                assert_eq!(f["text"], "012345")
            } else {
                assert_eq!(f["from"], "1000");
                assert!(f["text"].contains("012345"))
            }
            Json(json!({"RetStatus":1,"Value":"12345678901"}))
        }
        let app = Router::new()
            .route("/SendSMS", post(sms))
            .route("/BaseServiceNumber", post(sms))
            .route(
                "/token",
                post(|Form(f): Form<HashMap<String, String>>| async move {
                    assert_eq!(f["code_verifier"], "proof");
                    assert_eq!(f["client_secret"], "test");
                    Json(json!({"access_token":"sample"}))
                }),
            )
            .route(
                "/profile",
                get(|headers: HeaderMap| async move {
                    assert_eq!(headers["authorization"], "Bearer sample");
                    Json(json!({"sub":"123","email_verified":true}))
                }),
            );
        let listener = tokio::net::TcpListener::bind("127.0.0.1:0").await.unwrap();
        let base = format!("http://{}", listener.local_addr().unwrap());
        let task = tokio::spawn(async move { axum::serve(listener, app).await.unwrap() });
        let client = reqwest::Client::builder().no_proxy().build().unwrap();
        let mut cfg = Config {
            secret: "test".into(),
            sender: "1000".into(),
            ..Default::default()
        };
        for template in ["", "123"] {
            cfg.template = template.into();
            deliver(&client, &base, &cfg, "09123456789", "012345")
                .await
                .unwrap()
        }
        assert_eq!(
            google_subject(
                &client,
                &cfg,
                "proof",
                "code",
                &format!("{base}/token"),
                &format!("{base}/profile")
            )
            .await
            .unwrap(),
            "123"
        );
        task.abort()
    }
}
