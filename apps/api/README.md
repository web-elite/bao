# BAO API

Rust/Axum backend gateway for BAO. The first integration targets the OpenAI-compatible endpoint exposed by Dariche AI. Model IDs are passed through unchanged so routing and provider selection can be managed in Dariche AI / OmniRoute.

## Requirements

- Rust stable (edition 2024; Rust 1.85+)
- A Dariche AI API key

## Configure

Copy `.env.example` to `.env` and set `DARICHEAI_API_KEY`.

```bash
cp apps/api/.env.example apps/api/.env
```

## Run

From the repository root:

```bash
cargo run -p bao-api
```

The service listens on `0.0.0.0:8080` by default.

## Endpoints

- `GET /health` — liveness check.
- `GET /v1/models` — proxies the model list from Dariche AI.
- `POST /v1/chat/completions` — forwards OpenAI-compatible chat requests and streams the upstream response body, including SSE.

Example:

```bash
curl http://localhost:8080/v1/chat/completions \
  -H 'Content-Type: application/json' \
  -H 'Accept: text/event-stream' \
  -d '{
    "model": "YOUR_MODEL_ID",
    "stream": true,
    "messages": [{"role":"user","content":"سلام بائو"}]
  }'
```

## Routing responsibility

BAO does not select upstream providers or rewrite model identifiers. Configure model aliases, routing rules, fallbacks, and provider selection in Dariche AI / OmniRoute. BAO only sends requests to the configured Dariche AI base URL.

## Important MVP limitations

This is an initial provider gateway, not yet the complete public BAO application API. Before exposing it to users, add authentication, per-user authorization, rate limits, usage accounting, request-size limits, strict CORS origins, observability, and persistence. The current permissive CORS setting is for local integration only. Never put the Dariche API key in a browser app or commit it to Git.
