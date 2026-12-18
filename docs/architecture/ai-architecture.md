# AI System Architecture

**Status:** Proposed architecture, subject to validation.

## Design goals
- Provider-independent model integration.
- Separation of product policy from model-specific behavior.
- Explicit context and memory boundaries.
- Observable quality, latency, and cost.
- Testable safety and adaptive behavior.
- Incremental implementation without premature microservices.

## Logical components
### 1. API and application layer
Handles authentication, authorization, conversations, user settings, feedback, and product workflows.

### 2. Conversation orchestrator
Coordinates the request lifecycle: load permitted conversation context; determine request intent and risk signals; select an interaction strategy; build a bounded prompt/context package; call the configured model provider; validate and persist the response and metadata.

### 3. Model gateway
Provides a common interface for multiple LLM providers. It owns provider configuration, retries, timeouts, streaming, token accounting, and provider-specific error normalization.

### 4. Adaptive behavior engine
Selects response style and interaction strategy using the current request, explicit user preferences, and relevant context. It must not infer sensitive traits or make unsupported psychological conclusions.

### 5. Context builder
Assembles only relevant information for the current turn. Context should be bounded, sourced, and inspectable.

### 6. Memory manager
Extracts candidate memories, applies consent and retention rules, retrieves relevant memories, and supports user review/correction/deletion.

### 7. Safety layer
Applies input and output checks, crisis handling, professional-boundary rules, and abuse prevention. Safety must not depend solely on a model prompt.

### 8. Evaluation and observability
Tracks quality metrics, provider performance, cost, latency, safety outcomes, and user feedback while minimizing sensitive data in logs.

## Proposed technology direction
| Layer | Initial proposal |
|---|---|
| Backend | Laravel / PHP |
| Relational database | PostgreSQL |
| Vector retrieval | pgvector, only where justified |
| Cache and queues | Redis |
| Web client | React |
| Mobile client | React Native, pending validation |
| Model integration | Provider-agnostic adapter |
| File storage | S3-compatible object storage |

These are proposals, not implemented dependencies. Start with a modular monolith. Introduce separate services only when scale, deployment, or team boundaries justify them.

## Request lifecycle
1. Authenticate and authorize the user.
2. Validate request size and input.
3. Detect high-level intent and safety signals.
4. Retrieve relevant conversation context and permitted memories.
5. Select an interaction strategy and response constraints.
6. Construct a minimal prompt package.
7. Invoke the model through the gateway.
8. Apply output safety and format validation.
9. Persist the conversation and permitted metadata.
10. Return the response and collect optional feedback.

## Reliability
Use timeouts, bounded retries, provider fallback only when policy and data handling permit it, idempotency for retryable writes, queue-based background memory processing, explicit outage handling, cost budgets, and per-user usage controls.

## Security
Keep provider keys server-side. Apply authorization at every data access boundary. Avoid logging raw sensitive conversation content by default. Encrypt transport and stored sensitive data. Apply rate limits and abuse controls. Test prompt-injection resistance for retrieved content and tools.
