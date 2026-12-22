use super::*;
use base64::{Engine, engine::general_purpose::STANDARD as B64};
use ring::{digest, pbkdf2};
use std::num::NonZeroU32;
pub struct User(pub String, pub String);
pub(super) fn digest_of(s: &str) -> String {
    B64.encode(digest::digest(&digest::SHA256, s.as_bytes()))
}
impl FromRequestParts<App> for User {
    type Rejection = Error;
    async fn from_request_parts(p: &mut Parts, s: &App) -> Result<Self> {
        if !p.headers.contains_key("x-bao") {
            return Err(AUTH);
        }
        let token = p
            .headers
            .get(header::AUTHORIZATION)
            .and_then(|v| v.to_str().ok()?.strip_prefix("Bearer "))
            .or_else(|| {
                p.headers
                    .get(header::COOKIE)?
                    .to_str()
                    .ok()?
                    .split(';')
                    .find_map(|v| v.trim().strip_prefix("bao="))
            })
            .ok_or(AUTH)?;
        let hash = digest_of(token);
        let owner: String =
            query_scalar("SELECT owner FROM sessions WHERE digest=$1 AND expires>$2")
                .bind(&hash)
                .bind(now())
                .fetch_optional(&s.db)
                .await?
                .ok_or(AUTH)?;
        s.rate(owner.clone(), 180)?;
        Ok(User(owner, hash))
    }
}
#[derive(Deserialize)]
pub struct Credentials {
    username: String,
    password: String,
    enrollment: Option<String>,
}
fn check(password: String, salt: String, existing: Option<String>) -> Result<String> {
    let alg = pbkdf2::PBKDF2_HMAC_SHA256;
    let rounds = NonZeroU32::new(600000).unwrap();
    if let Some(hash) = existing {
        let bytes = B64.decode(&hash).map_err(|_| AUTH)?;
        pbkdf2::verify(alg, rounds, salt.as_bytes(), password.as_bytes(), &bytes)
            .map_err(|_| AUTH)?;
        return Ok(hash);
    }
    let mut out = [0u8; 32];
    pbkdf2::derive(alg, rounds, salt.as_bytes(), password.as_bytes(), &mut out);
    Ok(B64.encode(out))
}
pub async fn login(
    State(s): State<App>,
    Path(action): Path<String>,
    axum::extract::ConnectInfo(ip): axum::extract::ConnectInfo<std::net::SocketAddr>,
    headers: HeaderMap,
    Json(c): Json<Credentials>,
) -> Result<Response> {
    if !headers.contains_key("x-bao") {
        return Err(AUTH);
    }
    s.rate(ip.ip().to_string(), 20)?;
    let name = c.username.trim().to_lowercase();
    if !valid(&name, 64)
        || name.chars().count() < 3
        || !valid(&c.password, 256)
        || c.password.chars().count() < 10
    {
        return Err(INVALID);
    }
    let register = match action.as_str() {
        "register" => true,
        "login" => false,
        _ => return Err(MISSING),
    };
    let row: Option<(String, String, String)> =
        sqlx::query_as("SELECT id,salt,hash FROM accounts WHERE username=$1")
            .bind(&name)
            .fetch_optional(&s.db)
            .await?;
    let found = row.is_some();
    let (uid, salt, hash) = row.unwrap_or_else(|| (id(), id(), String::new()));
    let salt_copy = salt.clone();
    let encoded =
        tokio::task::spawn_blocking(move || check(c.password, salt_copy, found.then_some(hash)))
            .await
            .map_err(|_| AUTH)??;
    if register == found {
        return Err(AUTH);
    }
    let mut tx = s.db.begin().await?;
    if register {
        query("INSERT INTO accounts(id,username,salt,hash,settings) VALUES($1,$2,$3,$4,$5)")
            .bind(&uid)
            .bind(name)
            .bind(salt)
            .bind(encoded)
            .bind(json!(data::Settings::default()).to_string())
            .execute(&mut *tx)
            .await?;
        if let Some(ticket) = c.enrollment {
            let (provider, subject) = s.challenges.enroll(&ticket)?;
            query("INSERT INTO identities(provider, subject, owner) VALUES($1,$2,$3)")
                .bind(provider)
                .bind(subject)
                .bind(&uid)
                .execute(&mut *tx)
                .await?;
        }
    }
    issue(&s, uid, tx).await
}
pub async fn issue(
    s: &App,
    uid: String,
    mut tx: sqlx::Transaction<'_, sqlx::Any>,
) -> Result<Response> {
    let token = format!("{}{}", id(), id());
    query("DELETE FROM sessions WHERE expires<=$1")
        .bind(now())
        .execute(&mut *tx)
        .await?;
    query("INSERT INTO sessions VALUES($1,$2,$3)")
        .bind(digest_of(&token))
        .bind(uid)
        .bind(now() + 604800000)
        .execute(&mut *tx)
        .await?;
    tx.commit().await?;
    let cookie = format!(
        "bao={token}; HttpOnly; SameSite=Strict; Path=/api/v1; Max-Age=604800{}",
        if s.secure { "; Secure" } else { "" }
    );
    Ok(([(header::SET_COOKIE, cookie)], Json(json!({"token":token}))).into_response())
}
fn cleared() -> Response {
    (
        [(
            header::SET_COOKIE,
            "bao=; Max-Age=0; Path=/api/v1; HttpOnly; SameSite=Strict",
        )],
        Json(json!({"ok":true})),
    )
        .into_response()
}
pub async fn logout(State(s): State<App>, u: User) -> Result<Response> {
    query("DELETE FROM sessions WHERE digest=$1")
        .bind(u.1)
        .execute(&s.db)
        .await?;
    Ok(cleared())
}
pub async fn remove(State(s): State<App>, u: User, Json(body): Json<Value>) -> Result<Response> {
    let pw = body["password"]
        .as_str()
        .filter(|v| valid(v, 256))
        .ok_or(INVALID)?
        .to_string();
    s.rate(format!("delete{}", u.0), 5)?;
    let (salt, hash): (String, String) =
        sqlx::query_as("SELECT salt,hash FROM accounts WHERE id=$1")
            .bind(&u.0)
            .fetch_one(&s.db)
            .await?;
    tokio::task::spawn_blocking(move || check(pw, salt, Some(hash)))
        .await
        .map_err(|_| AUTH)??;
    query("DELETE FROM accounts WHERE id=$1")
        .bind(u.0)
        .execute(&s.db)
        .await?;
    Ok(cleared())
}
#[derive(Deserialize)]
pub struct Change {
    password: String,
    new_password: String,
    username: String,
}
pub async fn credentials(State(s): State<App>, u: User, Json(c): Json<Change>) -> Result {
    s.rate(format!("change{}", u.0), 5)?;
    let name = c.username.trim().to_lowercase();
    if !valid(&name, 64)
        || name.chars().count() < 3
        || !valid(&c.password, 256)
        || !valid(&c.new_password, 256)
        || c.new_password.chars().count() < 10
    {
        return Err(INVALID);
    }
    let (salt, hash): (String, String) =
        sqlx::query_as("SELECT salt,hash FROM accounts WHERE id=$1")
            .bind(&u.0)
            .fetch_one(&s.db)
            .await?;
    let next = id();
    let copy = next.clone();
    let (prev, encoded) = tokio::task::spawn_blocking(move || {
        Ok::<_, Error>((
            check(c.password, salt, Some(hash))?,
            check(c.new_password, copy, None)?,
        ))
    })
    .await
    .map_err(|_| AUTH)??;
    let mut tx = s.db.begin().await?;
    let _ = changed(
        query("UPDATE accounts SET username=$1,salt=$2,hash=$3 WHERE id=$4 AND hash=$5")
            .bind(name)
            .bind(next)
            .bind(encoded)
            .bind(&u.0)
            .bind(prev)
            .execute(&mut *tx)
            .await?
            .rows_affected(),
    )?;
    query("DELETE FROM recovery_codes WHERE owner=$1")
        .bind(&u.0)
        .execute(&mut *tx)
        .await?;
    query("DELETE FROM sessions WHERE owner=$1 AND digest<>$2")
        .bind(u.0)
        .bind(u.1)
        .execute(&mut *tx)
        .await?;
    tx.commit().await?;
    ok()
}

#[derive(Deserialize)]
pub struct Password {
    password: String,
}
pub async fn backup_code(State(s): State<App>, u: User, Json(v): Json<Password>) -> Result {
    s.rate(format!("backup{}", u.0), 3)?;
    if !valid(&v.password, 256) {
        return Err(INVALID);
    }
    let (salt, hash): (String, String) =
        sqlx::query_as("SELECT salt,hash FROM accounts WHERE id=$1")
            .bind(&u.0)
            .fetch_one(&s.db)
            .await?;
    let verified = tokio::task::spawn_blocking(move || check(v.password, salt, Some(hash)))
        .await
        .map_err(|_| AUTH)??;
    let code = id();
    let mut tx = s.db.begin().await?;
    let _ = changed(
        query("UPDATE accounts SET used=used WHERE id=$1 AND hash=$2")
            .bind(&u.0)
            .bind(verified)
            .execute(&mut *tx)
            .await?
            .rows_affected(),
    )?;
    query("INSERT INTO recovery_codes(owner,digest) VALUES($1,$2) ON CONFLICT(owner) DO UPDATE SET digest=excluded.digest").bind(u.0).bind(digest_of(&code)).execute(&mut *tx).await?;
    tx.commit().await?;
    Ok(Json(json!({"code":code})))
}
#[derive(Deserialize)]
pub struct Recover {
    code: String,
    password: String,
}
pub async fn recover(State(s): State<App>, h: HeaderMap, Json(v): Json<Recover>) -> Result {
    if !h.contains_key("x-bao")
        || !valid(&v.password, 256)
        || v.password.chars().count() < 10
        || v.code.len() > 80
    {
        return Err(INVALID);
    }
    s.rate("recover".into(), 20)?;
    let digest = digest_of(v.code.trim());
    let owner: String = query_scalar("SELECT owner FROM recovery_codes WHERE digest=$1")
        .bind(&digest)
        .fetch_optional(&s.db)
        .await?
        .ok_or(INVALID)?;
    let salt = id();
    let copy = salt.clone();
    let hash = tokio::task::spawn_blocking(move || check(v.password, copy, None))
        .await
        .map_err(|_| AUTH)??;
    let mut tx = s.db.begin().await?;
    let username: String =
        query_scalar("UPDATE accounts SET hash=$1,salt=$2 WHERE id=$3 RETURNING username")
            .bind(hash)
            .bind(salt)
            .bind(&owner)
            .fetch_one(&mut *tx)
            .await?;
    let _ = changed(
        query("DELETE FROM recovery_codes WHERE owner=$1 AND digest=$2")
            .bind(&owner)
            .bind(digest)
            .execute(&mut *tx)
            .await?
            .rows_affected(),
    )?;
    query("DELETE FROM sessions WHERE owner=$1")
        .bind(owner)
        .execute(&mut *tx)
        .await?;
    tx.commit().await?;
    Ok(Json(json!({"username":username})))
}
