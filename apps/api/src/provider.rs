use super::*;
use futures_util::{Stream, StreamExt};
const UPSTREAM: Error = Error(502, "upstream_failed");
pub fn allowed(s: &shop::Route, model: &str) -> Result<()> {
    if s.key.is_empty() || s.models.is_empty() {
        return Err(OFFLINE);
    }
    if !s.models.iter().any(|v| v == model) {
        return Err(INVALID);
    }
    Ok(())
}
async fn request(
    client: &reqwest::Client,
    s: &shop::Route,
    body: Option<&Value>,
) -> Result<reqwest::Response> {
    let req = match body {
        Some(b) => client.post(format!("{}/chat/completions", s.url)).json(b),
        None => client.get(format!("{}/models", s.url)),
    };
    req.bearer_auth(&s.key).send().await.map_err(|e| {
        if e.is_timeout() {
            Error(504, "timeout")
        } else {
            UPSTREAM
        }
    })
}
fn operator(s: &App, h: HeaderMap) -> Result<()> {
    let key = env::var("BAO_GATEWAY_TOKEN").unwrap_or_default();
    if key.len() < 32
        || h.get(header::AUTHORIZATION).and_then(|v| v.to_str().ok())
            != Some(&format!("Bearer {key}"))
    {
        return Err(AUTH);
    }
    s.rate("gateway".into(), 30)?;

    Ok(())
}
fn proxy(r: reqwest::Response) -> Result<Response> {
    let mut res = Response::builder().status(r.status());
    if let Some(ct) = r.headers().get(header::CONTENT_TYPE) {
        res = res.header(header::CONTENT_TYPE, ct);
    }
    res.body(axum::body::Body::from_stream(r.bytes_stream()))
        .map_err(|_| UPSTREAM)
}
pub async fn models(State(s): State<App>, h: HeaderMap) -> Result<Response> {
    operator(&s, h)?;
    let route = shop::route(&s).await?;
    if route.key.is_empty() {
        return Err(OFFLINE);
    }
    proxy(request(&s.client, &route, None).await?)
}
pub async fn gateway(State(s): State<App>, h: HeaderMap, Json(v): Json<Value>) -> Result<Response> {
    operator(&s, h)?;
    let route = shop::route(&s).await?;
    allowed(&route, v["model"].as_str().ok_or(INVALID)?)?;
    if v.get("stream").is_some_and(|value| !value.is_boolean())
        || v.get("temperature")
            .is_some_and(|v| v.as_f64().is_none_or(|n| !(0.0..=2.0).contains(&n)))
        || v.get("max_tokens")
            .is_some_and(|v| v.as_u64().is_none_or(|n| !(1..=8192).contains(&n)))
        || v["messages"]
            .as_array()
            .is_none_or(|a| a.is_empty() || a.len() > 100)
        || v.as_object().unwrap().keys().any(|k| {
            !matches!(
                k.as_str(),
                "messages" | "model" | "stream" | "max_tokens" | "temperature"
            )
        })
    {
        return Err(INVALID);
    }
    proxy(request(&s.client, &route, Some(&v)).await?)
}
pub enum Chunk {
    Text(String),
    Usage(Value),
    End,
}
fn parse(line: &[u8]) -> Result<Option<Chunk>> {
    let line = std::str::from_utf8(line).map_err(|_| UPSTREAM)?.trim();
    if line.is_empty() || line.starts_with(':') || line.starts_with("event:") {
        return Ok(None);
    }
    let data = line.strip_prefix("data:").ok_or(UPSTREAM)?.trim();
    if data == "[DONE]" {
        return Ok(Some(Chunk::End));
    }
    let v: Value = serde_json::from_str(data).map_err(|_| UPSTREAM)?;
    if !v["error"].is_null() {
        return Err(UPSTREAM);
    }
    if let Some(t) = v["choices"][0]["delta"]["content"].as_str() {
        return Ok(Some(Chunk::Text(t.into())));
    }
    if v["usage"].is_object() {
        return Ok(Some(Chunk::Usage(v["usage"].clone())));
    }
    if v["choices"].is_array() {
        return Ok(None);
    }
    Err(UPSTREAM)
}
pub async fn generate(
    s: &App,
    route: &shop::Route,
    mut body: Value,
) -> Result<impl Stream<Item = Result<Chunk>> + use<>> {
    if route.omni {
        body["stream_options"] = json!({"include_usage":true})
    }
    let res = request(&s.client, route, Some(&body)).await?;
    if !res.status().is_success() {
        return Err(if res.status().as_u16() == 429 {
            BUSY
        } else {
            UPSTREAM
        });
    }
    Ok(async_stream::try_stream! {
        let mut bytes = res.bytes_stream();
        let mut pending = Vec::new();
        while let Some(packet) = bytes.next().await {
            for b in packet.map_err(|_| UPSTREAM)? {
                if b == b'\n' {
                    if let Some(chunk) = parse(&pending)? {
                        let done = matches!(chunk, Chunk::End);
                        yield chunk;
                        if done {
                            return;
                        }
                    }
                    pending.clear();
                } else {
                    pending.push(b);
                    if pending.len() > 131072 {
                        Err(UPSTREAM)?
                    }
                }
            }
        }
        let last = parse(&pending)?;
        if !matches!(last, Some(Chunk::End)) {
            Err(UPSTREAM)?
        }
        yield Chunk::End;
    })
}
#[test]
fn events() {
    assert!(matches!(
        parse(br#"data: {"choices":[{"delta":{"content":"ok"}}]}"#),
        Ok(Some(Chunk::Text(_)))
    ));
    assert!(parse(b"data: broken").is_err());
    assert!(matches!(parse(b"data: [DONE]\r"), Ok(Some(Chunk::End))));
}

pub struct Discovery {
    source: String,
    updated: std::time::Instant,
    result: Result<Vec<String>>,
}
pub async fn discover(s: &App, c: &integrations::Config, force: bool) -> Result<Vec<String>> {
    let source = format!("{}\0{}", c.redirect, c.secret);
    let mut cache = s.discovery.lock().await;
    if let Some(row) = cache.as_ref() {
        if !force
            && row.source == source
            && row.updated.elapsed().as_secs() < if row.result.is_ok() { 120 } else { 10 }
        {
            return row.result.clone();
        }
    }
    let result = fetch_models(s, c).await;
    *cache = Some(Discovery {
        source,
        updated: std::time::Instant::now(),
        result: result.clone(),
    });
    result
}
async fn fetch_models(s: &App, c: &integrations::Config) -> Result<Vec<String>> {
    let failed = Error(502, "models_unavailable");
    let mut r = s
        .client
        .get(format!("{}/models", c.redirect))
        .bearer_auth(&c.secret)
        .timeout(Duration::from_secs(8))
        .send()
        .await
        .map_err(|_| failed)?
        .error_for_status()
        .map_err(|_| failed)?;
    let mut buf = Vec::new();
    while let Some(chunk) = r.chunk().await.map_err(|_| failed)? {
        if buf.len() + chunk.len() > 8_000_000 {
            return Err(failed);
        }
        buf.extend_from_slice(&chunk)
    }
    let v: Value = serde_json::from_slice(&buf).map_err(|_| failed)?;
    let mut seen = std::collections::HashSet::new();
    let ids: Vec<String> = v["data"]
        .as_array()
        .ok_or(failed)?
        .iter()
        .filter_map(|m| m["id"].as_str())
        .filter(|m| valid(m, 256) && !m.chars().any(char::is_control) && seen.insert(*m))
        .map(str::to_owned)
        .collect();
    if ids.is_empty() {
        return Err(Error(502, "models_empty"));
    }
    Ok(ids)
}
