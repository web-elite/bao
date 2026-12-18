# BAO Frontend Foundation Plan

**Status:** Initial UI prototype implemented; production implementation plan  
**Scope:** Responsive conversational web MVP

## Prototype status

An interactive React + TypeScript + Vite prototype now exists in `apps/web`. It includes a Persian RTL responsive shell, local conversation list, starter prompts, message composer, local demo replies, and a settings preview. It deliberately does not connect to a backend, persist messages, or call an AI model. The production implementation must replace mock behavior with the API contract in [api-contract.md](api-contract.md).

A GitHub Actions workflow builds the app on changes to `apps/web/**`. The current build is verified successful.

## 1. Recommended stack

| Concern | Initial choice | Rationale |
|---|---|---|
| UI | React + TypeScript | Mature ecosystem and typed component contracts |
| Build | Vite | Fast development and simple static asset pipeline |
| Styling | Tailwind CSS + CSS variables | Token-driven UI with responsive utilities |
| Routing | React Router | Small, explicit route model |
| Server state | TanStack Query | Caching, retries, invalidation |
| Local UI state | React state / context | Avoid unnecessary state framework |
| Forms | React Hook Form + Zod | Typed validation for settings and forms |
| Tests | Vitest + Testing Library + Playwright | Unit, component, and browser coverage |
| Accessibility | axe checks + manual keyboard review | Catch automated and interaction issues |

This is a proposal, not an implemented stack. Re-evaluate only if a concrete requirement justifies a change.

## 2. Suggested application structure

```text
apps/
  web/
    src/
      app/
        providers/
        router/
      components/
        ui/
        chat/
        navigation/
        character/
      features/
        auth/
        conversations/
        settings/
        feedback/
      hooks/
      lib/
        api/
        i18n/
        accessibility/
      styles/
        tokens.css
        globals.css
      test/
packages/
  contracts/
  design-tokens/
docs/
```

Keep feature boundaries clear without prematurely introducing a monorepo if the repository remains small. The structure can initially live in a single Vite app.

## 3. Route model

- `/` — welcome or redirect to the active chat.
- `/chat/:conversationId` — conversation.
- `/history` — searchable conversation history.
- `/settings` — profile, appearance, language, privacy.
- `/privacy` — data and memory controls.

Authentication routes are added when the backend contract is ready.

## 4. API contract boundary

The UI must depend on application-level contracts, not a specific LLM provider.

Initial endpoints to validate with backend design:
- `GET /api/v1/conversations`
- `POST /api/v1/conversations`
- `GET /api/v1/conversations/{id}/messages`
- `POST /api/v1/conversations/{id}/messages` (streaming response)
- `PATCH /api/v1/conversations/{id}`
- `DELETE /api/v1/conversations/{id}`
- `GET /api/v1/me/settings`
- `PATCH /api/v1/me/settings`
- `POST /api/v1/messages/{id}/feedback`

These are proposed contracts, not existing endpoints. Define request / response schemas and streaming event format before wiring the frontend.

## 5. Streaming contract proposal

Use Server-Sent Events initially unless bidirectional real-time interaction becomes necessary.

Suggested events:
- `message.started`
- `message.delta`
- `message.completed`
- `message.failed`
- `usage.updated`

Every event should include a request or message identifier. The client must handle disconnects, duplicate terminal events, cancellation, and retry without duplicating user messages.

## 6. Frontend quality gates

- TypeScript strict mode.
- No provider API keys in the browser.
- Centralized API client and typed error handling.
- Sanitized rendering for model-generated content.
- AbortController for cancellation.
- Draft preservation on recoverable errors.
- RTL, keyboard, reduced-motion, and responsive tests.
- No persistence of conversation content in local storage by default.
- End-to-end test for create, send, stream, stop, retry, rename, and delete.

## 7. Implementation sequence

1. Create app shell, route model, tokens, and typography.
2. Build reusable navigation, button, dialog, composer, and message components.
3. Build empty, loading, error, and streaming conversation states with mock data.
4. Add browser tests and accessibility checks.
5. Agree backend API and SSE contract.
6. Connect authentication and real conversation APIs.
7. Add privacy and memory controls only when backend lifecycle is implemented and tested.
