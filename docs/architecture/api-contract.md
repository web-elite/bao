# BAO API Contract v1.1

**Backend:** Rust + Axum (`apps/api`)  
**Upstream:** Dariche AI / OmniRoute, OpenAI-compatible  
**Base URL:** `https://api.daricheai.ir/v1`  
**Status:** Thin gateway scaffold implemented; product conversation API planned.

## Boundaries

- Web and Tauri clients call BAO only. They never call Dariche AI directly.
- Dariche AI credentials exist only in the Rust server environment.
- OmniRoute owns provider routing, aliases, and fallback configuration.
- BAO forwards the requested `model` identifier unchanged.
- BAO's product behavior, memory, safety, and conversation state remain independent of provider choice.

## Implemented gateway

| Method | BAO path | Upstream path |
|---|---|---|
| GET | `/v1/models` | `GET /models` |
| POST | `/v1/chat/completions` | `POST /chat/completions` |
| GET | `/health` | Local liveness |

The configured base URL must end in `/v1`. The backend appends only `/models` or `/chat/completions`.

## Environment

```dotenv
DARICHEAI_BASE_URL=https://api.daricheai.ir/v1
DARICHEAI_API_KEY=server_side_secret
PORT=8080
RUST_LOG=bao_api=info,tower_http=info
```

Never commit `.env`, embed provider keys in React/Tauri assets, or return them to clients.

## Chat request

```json
{
  "model": "YOUR_OMNIROUTE_MODEL_ALIAS",
  "stream": true,
  "messages": [
    {"role": "system", "content": "You are BAO, an adaptive AI companion."},
    {"role": "user", "content": "سلام بائو"}
  ]
}
```

The gateway sends an authenticated request to `{DARICHEAI_BASE_URL}/chat/completions`. The model identifier is passed through unchanged. Configure its destination and fallback rules in OmniRoute.

## Client topology

- Browser: React + Vite, configured with the BAO API origin.
- Desktop/mobile: Tauri 2 wrapping the shared React UI.
- All clients use the deployed BAO API over HTTPS.
- The API key is never included in client-side environment variables.

## Planned product API (not implemented yet)

| Method | Path | Purpose |
|---|---|---|
| POST | `/api/v1/conversations` | Create conversation |
| GET | `/api/v1/conversations` | List user's conversations |
| GET | `/api/v1/conversations/{id}` | Fetch conversation |
| DELETE | `/api/v1/conversations/{id}` | Delete conversation |
| GET | `/api/v1/conversations/{id}/messages` | Paginated history |
| POST | `/api/v1/conversations/{id}/messages` | Persist message and stream BAO response |
| GET/PATCH | `/api/v1/me/settings` | Read/update user settings |

These require authentication, ownership checks, persistence, idempotency, rate limits, and stable error envelopes.

## Production gates

The current gateway is an integration scaffold, not a public multi-user API. Before public launch:
- Add authentication and authorization.
- Replace permissive CORS with an explicit allowlist.
- Add request body limits, rate limits, and per-user usage budgets.
- Add safe timeout, retry, and client-disconnect cancellation behavior.
- Avoid logging prompts, completions, authorization headers, and API keys.
- Validate allowed model aliases and request parameters.
- Add tests for SSE, upstream errors, malformed requests, and timeouts.
- Restrict direct API access and terminate TLS at the public ingress.

OpenAI compatibility does not guarantee every optional feature. Verify tool calling, JSON mode, image input, embeddings, and model-specific parameters with the active Dariche AI / OmniRoute route before relying on them.
