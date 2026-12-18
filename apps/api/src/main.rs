use axum::{
    body::Body,
    extract::State,
    http::{header, HeaderMap, HeaderValue, StatusCode},
    response::{IntoResponse, Response},
    routing::{get, post},
    Json, Router,
};
use serde::Deserialize;
use std::{env, net::SocketAddr, sync::Arc, time::Duration};
use tower_http::{cors::CorsLayer, trace::TraceLayer};
use tracing::{error, info};

#[derive(Clone)]
struct AppState {
    client: reqwest::Client,
    upstream_base_url: String,
    upstream_api_key: String,
}

#[derive(Deserialize)]
struct ChatRequest {
    model: String,
    #[serde(flatten)]
    payload: serde_json::Map<String, serde_json::Value>,
}

#[tokio::main]
async fn main() {
    dotenvy::dotenv().ok();
    tracing_subscriber::fmt()
        .with_env_filter(env::var("RUST_LOG").unwrap_or_else(|_| "bao_api=info,tower_http=info".into()))
        .init();

    let base_url = env::var("DARICHEAI_BASE_URL")
        .unwrap_or_else(|_| "https://api.daricheai.ir/v1".to_string())
        .trim_end_matches('/')
        .to_string();
    let api_key = env::var("DARICHEAI_API_KEY")
        .expect("DARICHEAI_API_KEY must be set");
    let port: u16 = env::var("PORT").unwrap_or_else(|_| "8080".into())
        .parse().expect("PORT must be a valid port");

    let client = reqwest::Client::builder()
        .connect_timeout(Duration::from_secs(10))
        .timeout(Duration::from_secs(300))
        .pool_idle_timeout(Duration::from_secs(90))
        .build()
        .expect("failed to build HTTP client");

    let state = Arc::new(AppState {
        client,
        upstream_base_url: base_url,
        upstream_api_key: api_key,
    });

    let app = Router::new()
        .route("/health", get(health))
        .route("/v1/models", get(list_models))
        .route("/v1/chat/completions", post(chat_completions))
        .with_state(state)
        .layer(CorsLayer::permissive())
        .layer(TraceLayer::new_for_http());

    let addr = SocketAddr::from(([0, 0, 0, 0], port));
    info!(%addr, "BAO API starting");
    let listener = tokio::net::TcpListener::bind(addr).await.expect("failed to bind");
    axum::serve(listener, app).await.expect("server error");
}

async fn health() -> Json<serde_json::Value> {
    Json(serde_json::json!({
        "status": "ok",
        "service": "bao-api",
        "provider": "daricheai-openai-compatible"
    }))
}

async fn list_models(State(state): State<Arc<AppState>>) -> Response {
    let url = format!("{}/models", state.upstream_base_url);
    forward(state.client.get(url), &state.upstream_api_key).await
}

async fn chat_completions(
    State(state): State<Arc<AppState>>,
    headers: HeaderMap,
    Json(mut body): Json<ChatRequest>,
) -> Response {
    // The model identifier is intentionally passed through unchanged.
    // Configure routing, provider selection, and aliases in DaricheAI / OmniRoute.
    let model = body.model.clone();
    body.payload.insert("model".into(), serde_json::Value::String(model));

    let url = format!("{}/chat/completions", state.upstream_base_url);
    let mut request = state.client.post(url).json(&body.payload);

    if headers.get(header::ACCEPT).is_some() {
        request = request.header(
            header::ACCEPT,
            headers.get(header::ACCEPT).cloned().unwrap_or(HeaderValue::from_static("application/json")),
        );
    }

    forward(request, &state.upstream_api_key).await
}

async fn forward(request: reqwest::RequestBuilder, api_key: &str) -> Response {
    let response = match request
        .bearer_auth(api_key)
        .header(header::USER_AGENT, "BAO/0.1")
        .send()
        .await
    {
        Ok(response) => response,
        Err(err) => {
            error!(error = %err, "upstream request failed");
            return (
                StatusCode::BAD_GATEWAY,
                Json(serde_json::json!({
                    "error": {
                        "code": "upstream_unavailable",
                        "message": "The AI provider could not be reached."
                    }
                })),
            ).into_response();
        }
    };

    let status = StatusCode::from_u16(response.status().as_u16())
        .unwrap_or(StatusCode::BAD_GATEWAY);
    let content_type = response.headers().get(header::CONTENT_TYPE).cloned();
    let cache_control = response.headers().get(header::CACHE_CONTROL).cloned();
    let stream = response.bytes_stream();

    let mut builder = Response::builder().status(status);
    if let Some(value) = content_type {
        builder = builder.header(header::CONTENT_TYPE, value);
    }
    if let Some(value) = cache_control {
        builder = builder.header(header::CACHE_CONTROL, value);
    }

    builder.body(Body::from_stream(stream)).unwrap_or_else(|_| {
        (StatusCode::BAD_GATEWAY, "Failed to construct upstream response").into_response()
    })
}
