# ADR-0002: Start with a Modular Monolith

**Status:** Accepted as initial direction

## Context
The product is early and its domain boundaries are still being validated. Premature service separation would increase deployment and operational complexity.

## Decision
Start with a modular Laravel application. Keep conversation orchestration, model adapters, memory, safety, and product features separated through clear internal boundaries.

## Consequences
- Faster initial development and simpler operations.
- Modules can evolve independently within one deployment.
- Extract services only when scale, team ownership, or operational constraints justify the cost.
