# BAO API Contract v1.0

**Status:** Proposed contract for backend / frontend alignment  
**Base path:** `/api/v1`  
**Client:** First-party responsive web application  
**Streaming transport:** Fetch POST with Server-Sent Events framing

This document defines an application-level contract. It is not a claim that these endpoints are implemented.

## 1. Contract principles

- The API exposes BAO product concepts, never provider-specific model APIs.
- All resources are scoped to the authenticated user.
- Conversation content is private by default.
- Writes that may be retried accept an idempotency key.
- Responses use ISO-8601 UTC timestamps.
- Pagination uses opaque cursors.
- The API returns stable application error codes.
- Provider credentials and internal prompts never reach the browser.

## 2. Authentication

For a first-party Laravel web client, prefer a secure same-site session cookie with CSRF protection (for example, Laravel Sanctum's SPA flow). Do not store long-lived bearer tokens in localStorage.

Authentication endpoints are intentionally left to the authentication design. Every conversation and settings endpoint requires an authenticated user.

## 3. Resource shapes

### Conversation

```json
{
  "id": "uuid",
  "title": "string",
  "created_at": "2026-12-18T12:00:00Z",
  "updated_at": "2026-12-18T12:05:00Z",
  "last_message_at": "2026-12-18T12:05:00Z"
}
```

### Message

```json
{
  "id": "uuid",
  "conversation_id": "uuid",
  "role": "user",
  "content": "string",
  "created_at": "2026-12-18T12:00:00Z"
}
```

Allowed roles are `user` and `assistant`. Internal tool messages and provider traces are not part of the public conversation API.

## 4. Endpoints

| Method | Path | Purpose |
|---|---|---|
| GET | `/conversations` | List the current user's conversations |
| POST | `/conversations` | Create an empty conversation |
| GET | `/conversations/{id}` | Fetch one conversation |
| PATCH | `/conversations/{id}` | Rename a conversation |
| DELETE | `/conversations/{id}` | Delete a conversation and its messages according to retention policy |
| GET | `/conversations/{id}/messages` | Fetch messages using cursor pagination |
| POST | `/conversations/{id}/messages` | Create a user message and stream BAO's response |
| POST | `/messages/{id}/feedback` | Submit optional answer feedback |
| GET | `/me/settings` | Read user-facing settings |
| PATCH | `/me/settings` | Update user-facing settings |

### Create conversation

Request:

```json
{ "title": "گفتگوی جدید" }
```

Response: `201 Created` with the Conversation resource.

### Send message and stream response

Request headers:

```http
Content-Type: application/json
Accept: text/event-stream
Idempotency-Key: <unique-client-generated-key>
X-XSRF-TOKEN: <csrf-token-when-cookie-auth-is-used>
```

Request body:

```json
{
  "content": "متن پیام کاربر",
  "client_message_id": "uuid"
}
```

The endpoint persists the user message before starting model generation. The response is a streaming body using SSE framing over the POST request. The browser client consumes it with `fetch()` and a `ReadableStream`, allowing request cancellation through `AbortController`.

## 5. Streaming event contract

Each event has an event name and JSON data payload. Events are ordered within one response stream.

### `message.started`

```json
{
  "request_id": "uuid",
  "user_message": { "id": "uuid", "role": "user", "content": "..." },
  "assistant_message_id": "uuid"
}
```

### `message.delta`

```json
{
  "request_id": "uuid",
  "assistant_message_id": "uuid",
  "sequence": 1,
  "delta": "متن جدید"
}
```

### `message.completed`

```json
{
  "request_id": "uuid",
  "assistant_message": {
    "id": "uuid",
    "conversation_id": "uuid",
    "role": "assistant",
    "content": "پاسخ کامل",
    "created_at": "2026-12-18T12:01:00Z"
  }
}
```

### `message.failed`

```json
{
  "request_id": "uuid",
  "code": "generation_unavailable",
  "message": "امکان تولید پاسخ در حال حاضر وجود ندارد.",
  "retryable": true
}
```

Do not include raw provider errors, internal prompts, stack traces, or sensitive policy details.

### `usage.updated`

Optional event for product-level usage feedback. Expose only user-safe usage information; never expose hidden reasoning or internal provider traces.

## 6. Error format

Non-streaming errors use a consistent envelope:

```json
{
  "error": {
    "code": "validation_failed",
    "message": "اطلاعات ارسالی معتبر نیست.",
    "details": {
      "content": ["متن پیام الزامی است."]
    },
    "request_id": "uuid"
  }
}
```

Suggested stable codes:
- `unauthenticated`
- `forbidden`
- `not_found`
- `validation_failed`
- `rate_limited`
- `idempotency_conflict`
- `generation_unavailable`
- `request_timed_out`
- `temporarily_unavailable`

## 7. Reliability and cancellation

- The client creates one idempotency key per send attempt and reuses it only when retrying the same logical request.
- A deliberate new user submission must receive a new key.
- The server must not create duplicate user messages for a retried idempotent request.
- Client cancellation stops waiting for the stream. Backend cancellation behavior must be explicit and best-effort; do not assume closing the browser always stops provider computation.
- On disconnect, preserve the user's message and show a recoverable state.
- A retry must not silently duplicate a completed assistant response.
- Apply bounded timeouts, rate limits, and per-user usage budgets.

## 8. Privacy and deletion

- Authorize every conversation and message lookup against the authenticated owner.
- Deleting a conversation must define whether related messages, summaries, and derived memory are also deleted.
- Do not log raw message content by default.
- Feedback is optional and must not silently include unrelated conversation history.
- Memory endpoints are not included until consent, review, correction, and deletion semantics are implemented.

## 9. Open implementation decisions

- Exact pagination limits and cursor format.
- Whether conversation title generation is synchronous or asynchronous.
- Stream resume behavior after a network interruption.
- Backend cancellation semantics for provider requests.
- Retention and backup deletion guarantees.
- Whether usage events are needed in the first MVP.

Resolve these before connecting the frontend to production APIs.
