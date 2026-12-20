# BAO Rust Backend Architecture

**Status:** Product API implemented for local validation
**Backend:** Rust + Axum  
**LLM gateway:** Dariche AI OpenAI-compatible API  
**Routing owner:** Dariche AI / OmniRoute configuration

## Goals

- One backend API for the responsive web client.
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

## Current service

See [API contract](api-contract.md) and [operator setup](../../apps/api/README.md). The server uses Axum and SQLx. The auth module handles passwords and sessions. The data module owns settings, records and conversation history. The chat module coordinates turn leases, context and streaming. The provider module isolates upstream SSE and private operator endpoints. The policy module contains baseline risk and relevance checks. The database schema is in apps/api/src/schema.sql.

Release review, operator policy and infrastructure work remain in the [implementation checklist](../implementation.md).

## Cross-platform clients

Web clients should use the BAO API contract only. They must never call Dariche AI directly or receive the provider key. The current direct chat-completions route is an early integration endpoint; the product-level conversation API is available under /api/v1.
