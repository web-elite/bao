# ADR-0003: User-Controlled Memory

**Status:** Accepted as product principle

## Context
Long-term context can improve continuity but creates privacy and trust risks when users cannot understand or control what is retained.

## Decision
Memory is optional, transparent, reviewable, correctable, and deletable. Conversation history and long-term memory are separate concepts. Do not store every conversation as a permanent memory.

## Consequences
- Memory extraction and retrieval require explicit policies.
- Deletion must include derived indexes and caches.
- Personalization may be less extensive when memory is disabled, which is an intentional user choice.
