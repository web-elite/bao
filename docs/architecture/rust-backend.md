# BAO Rust Backend Architecture

**Status:** Initial implementation baseline  
**Backend:** Rust + Axum  
**LLM gateway:** Dariche AI OpenAI-compatible API  
**Routing owner:** Dariche AI / OmniRoute configuration

## Goals

- One backend API for web, mobile, and desktop clients.
- Keep provider-specific behavior behind a replaceable gateway boundary.
- Keep model IDs and provider routing under the operator's control in Dariche AI / OmniRoute.
- Stream generated tokens without buffering the full answer.
- Never expose provider credentials to clients.

## Provider configuration

Default base URL:

`https://api.daricheai.ir/v1`

The backend appends only the OpenAI-compatible resource paths:

- `GET /models`
- `POST /chat/completions`

The API key is loaded from `DARICHEAI_API_KEY`. It must be stored as a server-side secret. Do not commit `.env` files.

The client supplies the model identifier. BAO passes it through unchanged. Provider aliases, routing rules, fallback chains, and actual upstream model selection are configured in Dariche AI / OmniRoute, not in BAO.

## Initial service

The first Rust service lives in `apps/api` and exposes:

- `GET /health`
- `GET /v1/models`
- `POST /v1/chat/completions`

The chat endpoint forwards OpenAI-compatible JSON and streams the upstream response body, including SSE. It preserves upstream HTTP status and selected response headers.

## Planned modules

The initial gateway is deliberately small. The next backend increments should separate these modules:

1. `config` — validated environment configuration and secret handling.
2. `providers` — provider trait and OpenAI-compatible implementation.
3. `chat` — request validation, context assembly, and stream lifecycle.
4. `conversations` — persistence and ownership enforcement.
5. `auth` — sessions / tokens and account lifecycle.
6. `safety` — input/output policy checks and crisis escalation UX.
7. `memory` — consent-based user memory, review, correction, and deletion.
8. `usage` — per-account limits, metering, and abuse prevention.

## Security gates before public launch

The current service is an integration scaffold and must not be exposed as a public multi-user API yet. Before launch:

- Add authentication and authorization.
- Replace permissive CORS with explicit client origins.
- Add request body limits, rate limits, and per-user budgets.
- Add idempotency for message creation.
- Avoid logging prompts, completions, or API keys.
- Add timeout and retry policies that do not duplicate billable requests.
- Validate supported request fields and model permissions.
- Add cancellation propagation for disconnected streaming clients.
- Add tests for SSE, upstream errors, and malformed provider responses.

## Cross-platform clients

Web, mobile, and desktop clients should use the BAO API contract only. They must never call Dariche AI directly or receive the provider key. The current direct chat-completions route is an early integration endpoint; the product-level conversation API will be layered over it.
