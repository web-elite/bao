# BAO API contract v1.2

The Rust service listens on loopback. Expose only /api/v1 via HTTPS for product clients. GET /health returns service liveness independently of provider configuration. All product requests require X-BAO: 1 and JSON bodies when applicable. Responses have Cache-Control: no-store. Authentication uses a SameSite Strict HttpOnly cookie scoped to /api/v1 or a bearer token. Use the login response token only in memory. Expiry is seven days. Configure Secure cookies for HTTPS.

## Product endpoints under /api/v1

| Method | Path | Request and response |
|---|---|---|
| POST | /auth/register or /auth/login | username (3–64 characters), password (10–256). Registration accepts an optional one-use enrollment ticket. Returns token and sets cookie |
| GET | /auth/options | Public booleans sms and google |
| POST | /auth/sms/send | phone, returns ok after provider acceptance |
| POST | /auth/sms/verify | phone and code, returns a session or enrollment ticket |
| POST | /auth/google/start | Origin must match configured redirect host. Returns url and state |
| POST | /auth/google/finish | code and state, returns a session or enrollment ticket |
| GET | /admin/status | Requires X-BAO-Admin independently of user sessions. Counts, model readiness, editable provider settings without secrets |
| POST | /admin/sms, /admin/google or /admin/omni | Same authorization. Send enabled, login and optional secret, plus sender and template for SMS or redirect for Google. Returns settings with hasSecret |
| GET / POST | /admin/manage | Admin token. Inspect aggregate account usage and pending orders, set catalog, change memory flag, approve or decline payment |
| GET / POST | /shop | Catalog, entitlement and recent orders, or submit payment reference with item, days and price |
| POST | /me/credentials | username, password and new_password. Revokes other sessions |
| POST | /logout | Invalidates current session |
| DELETE | /me | Requires password. Cascades through sessions, chats, messages and records |
| GET | /me/export | JSON username, settings, conversations, messages (including images and feedback), records |
| GET | /me/settings | settings, models array and provider configuration flag ready |
| PATCH | /me/settings | Subset of name, email, bio, city, outfit, theme (system/light/dark/gothic/programming/frost/jungle/rain/sunset), language (fa/en), memory, achievements, style (adaptive/brief/detailed). Returns settings |
| POST | /conversations | title (1–100 characters), optional id UUID for replay. Returns conversation |
| GET | /conversations | Array of id, title, updated, summary in descending recency |
| GET / PATCH / DELETE | /conversations/{id} | Fetch, set title or remove with all dependent turns |
| GET | /conversations/{id}/messages | Last 20 turns ascending. Use before=oldestCreatedMs for older history |
| POST | /conversations/{id}/messages | id UUID, prompt (1–6000 chars), optional model and image (JPEG/PNG/WebP data URL, max 1,500,000 decoded bytes). Returns SSE |
| POST | /messages/{id}/feedback | feedback -1, 0 or 1 for a completed turn |
| GET / POST | /records | List or create kind memory, goal or progress with content (1–500 chars). A progress record requires parent goal ID. Optional goal reminder as Unix milliseconds string |
| PATCH / DELETE | /records/{id} | Replace editable fields using kind, content, reminder and done, or delete. Parent deletion cascades |
| DELETE | /records | Clear all memory notes, preserving goals |

History turns contain id, chat, created (Unix milliseconds), prompt, image, answer and feedback. An empty answer indicates an incomplete request. The summary is an extract of the last four answered prompts. It is not stored as a long-term memory.

## Streaming

Each event has a JSON data line with the turn id and data. Events include message.started (null), message.delta (partial text), usage.updated (tokens and cost when supplied), message.completed (full text) or message.failed (error code). Comments are keepalives. Render text as text, never HTML. The first terminal event wins. A disconnect before a terminal event is retryable. Stop by aborting the fetch. Reuse the original id, prompt and image for retry. Completed retries return only message.completed. Concurrent retries may receive 409 until the active request finishes or its lease expires. Interrupted turns can require a new billable call. No automatic resend.

Errors before streaming use an HTTP status with an error object containing code. Common cases include invalid_request, unauthorized, not_found, conflict, in_progress, limit_exceeded, provider_unconfigured and memory_disabled. Request bodies are limited to 3 MB. Configured provider attempts are counted against the daily allowance, including failures. No model key or raw provider error is sent to product clients.

## Operator integration

GET /v1/models and POST /v1/chat/completions require a separate BAO_GATEWAY_TOKEN via Bearer. They are disabled by default. The gateway forwards supported fields model, messages, stream, max_tokens and temperature. Model aliases must be allowed and pass through unchanged. Dariche AI / OmniRoute manages routing. The raw gateway bypasses product orchestration and must remain private. See [server settings](../../apps/api/README.md).
