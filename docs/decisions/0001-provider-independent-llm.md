# ADR-0001: Provider-Independent LLM Integration

**Status:** Accepted as initial direction

## Context
BAO's behavior and product value should not depend on one model vendor. Providers may differ in quality, latency, cost, availability, privacy terms, and supported capabilities.

## Decision
Use a server-side model gateway with a common internal interface. Keep provider-specific request and response handling behind adapters.

## Consequences
- Providers can be evaluated and changed with less product-level disruption.
- Model-specific capabilities must be represented explicitly.
- Provider fallback must respect privacy, data residency, and user settings.
- The gateway adds abstraction and testing work, which is justified by portability.
