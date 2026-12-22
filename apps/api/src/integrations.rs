use super::*;
use base64::{Engine, engine::general_purpose::STANDARD as B64};
use ring::{
    aead, hmac,
    rand::{SecureRandom, SystemRandom},
};

const LOCKED: Error = Error(503, "settings_key_required");

pub fn key() -> std::result::Result<Option<aead::LessSafeKey>, &'static str> {
    let v = env::var("BAO_SETTINGS_KEY").unwrap_or_default();
    if v.is_empty() {
        return Ok(None);
    }
    let raw = B64.decode(v).map_err(|_| "Invalid BAO_SETTINGS_KEY")?;
    let key = aead::UnboundKey::new(&aead::AES_256_GCM, &raw)
        .map_err(|_| "BAO_SETTINGS_KEY needs 32 bytes")?;
    Ok(Some(aead::LessSafeKey::new(key)))
}

#[derive(Deserialize, Serialize, Default)]
#[serde(default, deny_unknown_fields)]
pub struct Config {
    pub enabled: bool,
    pub login: String,
    pub secret: String,
    pub sender: String,
    pub template: String,
    pub redirect: String,
}
impl Config {
    fn from_env(provider: &str) -> Self {
        if provider == "omni" {
            return Self::default();
        }
        let read = |name| env::var(name).unwrap_or_default();
        let mut cfg = if provider == "google" {
            Self {
                login: read("GOOGLE_CLIENT_ID"),
                secret: read("GOOGLE_CLIENT_SECRET"),
                redirect: read("GOOGLE_REDIRECT_URI"),
                ..Default::default()
            }
        } else {
            Self {
                login: read("MELIPAYAMAK_USERNAME"),
                secret: read("MELIPAYAMAK_PASSWORD"),
                sender: read("MELIPAYAMAK_FROM"),
                template: read("MELIPAYAMAK_BODY_ID"),
                ..Default::default()
            }
        };
        cfg.enabled = cfg.complete(provider);
        cfg
    }
    fn complete(&self, provider: &str) -> bool {
        if !valid(&self.secret, 512) || (provider != "omni" && !valid(&self.login, 256)) {
            return false;
        }
        match provider {
            "sms" => {
                let digits = |s: &str| valid(s, 20) && s.bytes().all(|b| b.is_ascii_digit());
                if self.template.is_empty() {
                    digits(&self.sender)
                } else {
                    digits(&self.template) && self.template.parse::<u32>().is_ok_and(|n| n > 0)
                }
            }
            "omni" => reqwest::Url::parse(&self.redirect).is_ok_and(|url| {
                url.username().is_empty()
                    && url.password().is_none()
                    && url.query().is_none()
                    && url.fragment().is_none()
                    && url.path().ends_with("/v1")
                    && (url.scheme() == "https"
                        || url.scheme() == "http"
                            && matches!(url.host_str(), Some("localhost" | "127.0.0.1")))
            }),
            "google" => {
                self.login.ends_with(".apps.googleusercontent.com")
                    && self
                        .login
                        .bytes()
                        .all(|b| b.is_ascii_alphanumeric() || b".-_".contains(&b))
                    && self
                        .redirect
                        .strip_suffix("/auth/google/callback")
                        .is_some_and(allowed_origin)
            }
            _ => false,
        }
    }
    fn public(&self) -> Value {
        json!({"enabled":self.enabled,"login":self.login,"sender":self.sender,"template":self.template,"redirect":self.redirect,"hasSecret":!self.secret.is_empty()})
    }
    fn encrypt(&self, key: &aead::LessSafeKey, provider: &str) -> Result<String> {
        let mut nonce = [0u8; 12];
        SystemRandom::new().fill(&mut nonce).map_err(|_| LOCKED)?;
        let mut raw = serde_json::to_vec(self).map_err(|_| INVALID)?;
        key.seal_in_place_append_tag(
            aead::Nonce::assume_unique_for_key(nonce),
            aead::Aad::from(provider.as_bytes()),
            &mut raw,
        )
        .map_err(|_| LOCKED)?;
        Ok(B64.encode([nonce.as_slice(), &raw].concat()))
    }
    fn decrypt(key: &aead::LessSafeKey, provider: &str, encoded: String) -> Result<Self> {
        let mut raw = B64.decode(encoded).map_err(|_| LOCKED)?;
        let (nonce, data) = raw.split_at_mut_checked(12).ok_or(LOCKED)?;
        let plain = key
            .open_in_place(
                aead::Nonce::try_assume_unique_for_key(nonce).map_err(|_| LOCKED)?,
                aead::Aad::from(provider.as_bytes()),
                data,
            )
            .map_err(|_| LOCKED)?;
        serde_json::from_slice(plain).map_err(|_| LOCKED)
    }
}
fn allowed_origin(origin: &str) -> bool {
    let Ok(url) = reqwest::Url::parse(origin) else {
        return false;
    };
    url.origin().ascii_serialization() == origin
        && (url.scheme() == "https"
            || url.scheme() == "http" && matches!(url.host_str(), Some("localhost" | "127.0.0.1")))
        && env::var("BAO_ORIGINS")
            .unwrap_or_else(|_| "http://127.0.0.1:5173,http://localhost:5173".into())
            .split(',')
            .any(|v| v.trim() == origin)
}
pub async fn load(s: &App, provider: &str) -> Result<Config> {
    let value: Option<String> = query_scalar("SELECT envelope FROM integrations WHERE provider=$1")
        .bind(provider)
        .fetch_optional(&s.db)
        .await?;
    match value {
        Some(v) => Config::decrypt(s.settings_key.as_ref().ok_or(LOCKED)?, provider, v),
        None => Ok(Config::from_env(provider)),
    }
}
pub async fn active(s: &App, provider: &str) -> Result<Config> {
    let cfg = load(s, provider).await?;
    if cfg.enabled && cfg.complete(provider) {
        Ok(cfg)
    } else {
        Err(Error(503, "login_disabled"))
    }
}
pub async fn options(State(s): State<App>) -> Result {
    Ok(Json(
        json!({"google":active(&s,"google").await.is_ok(),"sms":active(&s,"sms").await.is_ok()}),
    ))
}
pub fn admin(s: &App, headers: &HeaderMap) -> Result<()> {
    if identity::admin_phone().is_some() {
        let supplied = headers
            .get("x-bao-admin")
            .and_then(|v| v.to_str().ok())
            .ok_or(AUTH)?;
        if s.challenges.operator(supplied) {
            return s.rate("admin-session".into(), 120);
        }
        primary(s, headers)?;
        return Err(Error(403, "admin_otp_required"));
    }
    primary(s, headers)
}
pub fn primary(s: &App, headers: &HeaderMap) -> Result<()> {
    s.rate("admin".into(), 120)?;
    let supplied = headers.get("x-bao-admin").ok_or(AUTH)?.as_bytes();
    if s.admin_token.len() < 32 {
        return Err(AUTH);
    }
    let key = hmac::Key::new(hmac::HMAC_SHA256, s.admin_token.as_bytes());
    let tag = hmac::sign(&key, s.admin_token.as_bytes());
    hmac::verify(&key, supplied, tag.as_ref()).map_err(|_| AUTH)
}
pub async fn status(State(s): State<App>, headers: HeaderMap) -> Result {
    if desk::staff(&headers) {
        return Ok(Json(json!({"support":true})));
    }
    admin(&s, &headers)?;
    let users: i64 = query_scalar("SELECT COUNT(*) FROM accounts")
        .fetch_one(&s.db)
        .await?;
    let conversations: i64 = query_scalar("SELECT COUNT(*) FROM conversations")
        .fetch_one(&s.db)
        .await?;
    let messages: i64 = query_scalar("SELECT COUNT(*) FROM turns")
        .fetch_one(&s.db)
        .await?;
    Ok(Json(
        json!({"users":users,"conversations":conversations,"messages":messages,
        "ai":{"configured":!s.key.is_empty()&&!s.models.is_empty(),"models":s.models},
        "omni":load(&s,"omni").await?.public(),"writable":s.settings_key.is_some(),"google":load(&s,"google").await?.public(),"sms":load(&s,"sms").await?.public()}),
    ))
}
pub async fn save(
    State(s): State<App>,

    Path(provider): Path<String>,
    headers: HeaderMap,
    Json(mut cfg): Json<Config>,
) -> Result {
    admin(&s, &headers)?;
    if !matches!(provider.as_str(), "google" | "sms" | "omni") {
        return Err(MISSING);
    }
    let key = s.settings_key.as_ref().ok_or(LOCKED)?;
    if provider == "omni" {
        cfg.login.clear();
        cfg.redirect = cfg.redirect.trim().trim_end_matches('/').to_owned();
    }
    if cfg.secret.is_empty() {
        let old = load(&s, &provider).await?;
        if provider == "omni" && !old.secret.is_empty() && old.redirect != cfg.redirect {
            return Err(Error(400, "key_required"));
        }
        cfg.secret = old.secret
    }
    if cfg.enabled && !cfg.complete(&provider)
        || [
            &cfg.sender,
            &cfg.template,
            &cfg.secret,
            &cfg.login,
            &cfg.redirect,
        ]
        .iter()
        .any(|v| v.len() > 512 || v.chars().any(char::is_control))
    {
        return Err(INVALID);
    }
    if provider == "omni" && cfg.enabled {
        provider::discover(&s, &cfg, true).await?;
    }
    query("INSERT INTO integrations(provider,envelope) VALUES($1,$2) ON CONFLICT(provider) DO UPDATE SET envelope=excluded.envelope")
        .bind(&provider).bind(cfg.encrypt(key,&provider)?).execute(&s.db).await?;
    Ok(Json(cfg.public()))
}

#[cfg(test)]
mod tests {
    use super::*;
    #[test]
    fn encrypted_settings_are_scoped_and_redacted() {
        let key =
            aead::LessSafeKey::new(aead::UnboundKey::new(&aead::AES_256_GCM, &[7; 32]).unwrap());
        let cfg = Config {
            secret: "private-value".into(),
            ..Default::default()
        };
        let value = cfg.encrypt(&key, "sms").unwrap();
        assert_ne!(value, cfg.encrypt(&key, "sms").unwrap());
        assert!(!cfg.public().to_string().contains(&cfg.secret));
        assert!(Config::decrypt(&key, "google", value.clone()).is_err());
        assert_eq!(
            Config::decrypt(&key, "sms", value).unwrap().secret,
            cfg.secret
        );
    }
}
