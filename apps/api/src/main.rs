use axum::{
    Json, Router,
    extract::{DefaultBodyLimit, FromRequestParts, Path, Query, State},
    http::{HeaderMap, StatusCode, header, request::Parts},
    response::{IntoResponse, Response},
    routing::{delete, get, post},
};
use serde::{Deserialize, Serialize};
use serde_json::{Value, json};
use sqlx::{AnyPool, Row, query, query_scalar};
use std::{
    collections::HashMap,
    env,
    sync::{Arc, Mutex},
    time::{Duration, SystemTime},
};
use uuid::Uuid;
mod auth;
mod brain;
mod chat;
mod data;
mod desk;
mod identity;
mod integrations;
mod library;
mod models;
mod notebook;
mod policy;
mod provider;
mod shop;
mod voucher;
use auth::User;

type App = Arc<Server>;
struct Server {
    db: AnyPool,
    client: reqwest::Client,
    url: String,
    key: String,
    models: Vec<String>,
    limit: i64,
    rates: Mutex<HashMap<String, (i64, u32)>>,
    secure: bool,
    admin_token: String,
    settings_key: Option<ring::aead::LessSafeKey>,
    discovery: tokio::sync::Mutex<Option<provider::Discovery>>,
    challenges: identity::Challenges,
}
fn now() -> i64 {
    SystemTime::now()
        .duration_since(SystemTime::UNIX_EPOCH)
        .unwrap_or_default()
        .as_millis() as i64
}
fn id() -> String {
    Uuid::new_v4().to_string()
}
fn valid(s: &str, max: usize) -> bool {
    !s.trim().is_empty() && !s.contains('\0') && s.chars().count() <= max
}
#[derive(Debug, Clone, Copy)]
struct Error(u16, &'static str);
const INVALID: Error = Error(400, "invalid_request");
const MISSING: Error = Error(404, "not_found");
const AUTH: Error = Error(401, "unauthorized");
const BUSY: Error = Error(429, "limit_exceeded");
const OFFLINE: Error = Error(503, "provider_unconfigured");
impl IntoResponse for Error {
    fn into_response(self) -> Response {
        (
            StatusCode::from_u16(self.0).unwrap(),
            Json(json!({"error":{"code":self.1}})),
        )
            .into_response()
    }
}
impl From<sqlx::Error> for Error {
    fn from(e: sqlx::Error) -> Self {
        match e {
            sqlx::Error::RowNotFound => MISSING,
            sqlx::Error::Database(ref d) if d.is_unique_violation() => Error(409, "conflict"),
            _ => {
                tracing::error!("database operation failed");
                Error(500, "database_error")
            }
        }
    }
}
type Result<T = Json<Value>> = std::result::Result<T, Error>;
fn ok() -> Result {
    Ok(Json(json!({"ok":true})))
}
fn changed(n: u64) -> Result {
    if n == 0 { Err(MISSING) } else { ok() }
}
impl Server {
    fn rate(&self, key: String, max: u32) -> Result<()> {
        let minute = now() / 60000;
        let mut map = self.rates.lock().unwrap();
        map.retain(|_, v| v.0 == minute);
        let v = map.entry(key).or_insert((minute, 0));
        if v.1 >= max {
            return Err(BUSY);
        }
        v.1 += 1;
        Ok(())
    }
}
#[tokio::main]
async fn main() -> std::result::Result<(), Box<dyn std::error::Error>> {
    if dotenvy::dotenv().is_err() {
        dotenvy::from_path("apps/api/.env").ok();
    }
    tracing_subscriber::fmt()
        .with_env_filter("bao_api=info")
        .init();
    sqlx::any::install_default_drivers();
    let dsn = env::var("DATABASE_URL").unwrap_or_else(|_| "sqlite://bao.sqlite?mode=rwc".into());
    let db = sqlx::any::AnyPoolOptions::new()
        .max_connections(if dsn.starts_with("sqlite") { 1 } else { 10 })
        .connect(&dsn)
        .await?;
    sqlx::raw_sql(include_str!("schema.sql"))
        .execute(&db)
        .await?;
    let url = env::var("DARICHEAI_BASE_URL")
        .unwrap_or_else(|_| "https://api.daricheai.ir/v1".into())
        .trim_end_matches('/')
        .to_owned();
    if !(url.starts_with("https://") || url.starts_with("http://127.0.0.1:"))
        || !url.ends_with("/v1")
    {
        return Err("invalid provider URL".into());
    }
    let state = Arc::new(Server {
        db,
        client: reqwest::Client::builder()
            .connect_timeout(Duration::from_secs(8))
            .timeout(Duration::from_secs(120))
            .redirect(reqwest::redirect::Policy::none())
            .build()?,
        url,
        key: env::var("DARICHEAI_API_KEY").unwrap_or_default(),
        models: env::var("BAO_MODELS")
            .unwrap_or_default()
            .split(',')
            .map(str::trim)
            .filter(|s| !s.is_empty())
            .map(String::from)
            .collect(),
        limit: env::var("BAO_DAILY_LIMIT")
            .unwrap_or_else(|_| "1000".into())
            .parse()?,
        rates: Mutex::default(),
        secure: env::var("BAO_SECURE_COOKIE").as_deref() == Ok("true"),
        admin_token: env::var("BAO_ADMIN_TOKEN").unwrap_or_default(),
        settings_key: integrations::key()?,
        discovery: Default::default(),
        challenges: Default::default(),
    });
    let origins = env::var("BAO_ORIGINS")
        .unwrap_or_else(|_| "http://127.0.0.1:5173,http://localhost:5173".into())
        .split(',')
        .map(|v| v.trim().parse::<axum::http::HeaderValue>())
        .collect::<std::result::Result<Vec<_>, _>>()?;
    use axum::http::Method;
    let cors = tower_http::cors::CorsLayer::new()
        .allow_origin(origins)
        .allow_credentials(true)
        .allow_headers([
            header::CONTENT_TYPE,
            header::AUTHORIZATION,
            header::HeaderName::from_static("x-bao"),
            header::HeaderName::from_static("x-bao-admin"),
        ])
        .allow_methods([Method::GET, Method::POST, Method::PATCH, Method::DELETE]);
    let api = Router::new()
        .route("/me/recovery", post(auth::backup_code))
        .route("/auth/recover", post(auth::recover))
        .route("/auth/{action}", post(auth::login))
        .route("/admin/tickets", get(desk::tickets).post(desk::answer))
        .route("/admin/login", post(identity::admin_login))
        .route("/admin/logout", post(identity::admin_logout))
        .route("/admin/audit", get(desk::log))
        .route("/admin/content", post(desk::publish))
        .route(
            "/admin/instructions",
            get(desk::versions).post(desk::revise),
        )
        .route("/tickets", get(desk::mine).post(desk::add))
        .route("/content", get(desk::content))
        .route("/admin/routes", get(brain::report))
        .route("/admin/usage", get(models::usage))
        .route("/admin/models/batch", post(models::batch))
        .route("/admin/models", get(models::list).post(models::save))
        .route("/me/models", get(data::models))
        .route("/admin/status", get(integrations::status))
        .route("/admin/{provider}", post(integrations::save))
        .route("/auth/options", get(integrations::options))
        .route("/auth/sms/send", post(identity::send))
        .route("/auth/sms/verify", post(identity::verify))
        .route("/auth/google/start", post(identity::start))
        .route("/auth/google/finish", post(identity::finish))
        .route("/admin/coupon", post(voucher::issue))
        .route("/admin/margin", get(voucher::margin))
        .route("/redeem", post(voucher::redeem))
        .route("/shop", get(shop::view).post(shop::order))
        .route("/admin/manage", get(shop::dashboard).post(shop::manage))
        .route("/logout", post(auth::logout))
        .route("/me/credentials", post(auth::credentials))
        .route("/me", delete(auth::remove))
        .route("/me/settings", get(data::settings).patch(data::save))
        .route("/me/notes/{kind}", get(notebook::list).post(notebook::put))
        .route("/me/notes/{kind}/{item}", delete(notebook::remove))
        .route(
            "/me/sessions",
            get(library::sessions).post(library::disconnect),
        )
        .route("/me/favorites", get(library::favorites))
        .route("/messages/{id}/favorite", post(library::mark))
        .route("/messages/{id}/branch", post(library::branch))
        .route("/shares", post(library::share))
        .route("/shares/{id}", delete(library::revoke))
        .route("/shared", post(library::read))
        .route("/conversations/{id}/tags", post(library::tag))
        .route("/me/search", post(library::search))
        .route("/me/export", get(data::export))
        .route(
            "/records",
            get(data::records).post(data::add).delete(data::clear),
        )
        .route("/records/{id}", delete(data::remove).patch(data::edit))
        .route("/conversations", get(data::list).post(data::create))
        .route(
            "/conversations/{id}",
            get(data::one).patch(data::rename).delete(data::delete_chat),
        )
        .route(
            "/conversations/{id}/messages",
            get(data::history).post(chat::send),
        )
        .route("/messages/{id}/feedback", post(data::feedback))
        .layer(axum::middleware::from_fn_with_state(
            state.clone(),
            desk::audit,
        ));
    notebook::cleanup(&state.db).await?;
    let db = state.db.clone();
    tokio::spawn(async move {
        loop {
            tokio::time::sleep(Duration::from_secs(60)).await;
            if notebook::cleanup(&db).await.is_err() {
                tracing::warn!("cleanup failed")
            }
        }
    });
    let app = Router::new()
        .nest("/api/v1", api)
        .route(
            "/health",
            get(|| async { Json(json!({"status":"ok","service":"bao-api"})) }),
        )
        .route("/v1/models", get(provider::models))
        .route("/v1/chat/completions", post(provider::gateway))
        .with_state(state)
        .layer(DefaultBodyLimit::max(3_000_000))
        .layer(cors)
        .layer(axum::middleware::map_response(
            |mut r: Response| async move {
                if matches!(r.status().as_u16(), 400 | 413 | 415 | 422)
                    && !r.headers().contains_key("content-type")
                    || r.status().is_client_error()
                        && r.headers()
                            .get("content-type")
                            .is_some_and(|v| v.to_str().unwrap_or("").starts_with("text/plain"))
                {
                    r = Error(r.status().as_u16(), "invalid_request").into_response();
                }
                r.headers_mut()
                    .insert(header::CACHE_CONTROL, "no-store".parse().unwrap());
                r
            },
        ));
    let port: u16 = env::var("PORT").unwrap_or_else(|_| "8080".into()).parse()?;
    let listener = tokio::net::TcpListener::bind(("127.0.0.1", port)).await?;
    tracing::info!(port, "BAO ready");
    axum::serve(
        listener,
        app.into_make_service_with_connect_info::<std::net::SocketAddr>(),
    )
    .await?;
    Ok(())
}
