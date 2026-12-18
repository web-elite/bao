# ADR 0004: Web-first responsive client

- **Status:** Accepted for MVP planning
- **Date:** 2026-12-18
- **Decision owners:** BAO product direction

## Context

BAO needs a usable conversational product before expanding into native mobile applications. The product is still in definition and has no production frontend or backend. Building multiple clients immediately would multiply design and integration work before validating the core interaction.

## Decision

Plan a responsive, Persian-first web application as the first client. Use React and TypeScript with Vite as the initial implementation proposal. Keep API contracts provider-independent and avoid exposing model-provider credentials in the browser.

The initial UI must support mobile and desktop layouts, RTL, keyboard navigation, reduced motion, and accessible message streaming.

## Consequences

### Positive
- One client supports desktop and mobile browsers.
- Faster iteration on conversation UX.
- Easier validation before native app investment.
- Clear separation between frontend and backend / model provider.

### Trade-offs
- Native platform capabilities may be limited compared with dedicated apps.
- Push notifications and deep device integration are deferred.
- Responsive browser behavior must be tested carefully, especially around mobile keyboards and safe areas.

## Revisit when

Reconsider a native client when user research demonstrates a meaningful need for native capabilities, offline behavior, or platform-specific distribution that a web app cannot meet well.
