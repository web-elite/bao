# Memory, Personalization, and Privacy

## Purpose
Memory should provide continuity and reduce repetitive explanations. It must remain user-controlled and should never become a hidden profile that users cannot inspect or correct.

## Memory categories
### Profile memory
Stable, useful preferences or context voluntarily shared by the user, such as preferred language or communication style.

### Episodic memory
Specific events the user considers meaningful and wants BAO to retain.

### Goal memory
User-defined goals, plans, and progress.

### Preference memory
Explicit preferences about response length, tone, formatting, and interaction style.

### Behavioral observations
Potential patterns noticed across conversations. These must be treated as tentative hypotheses, not diagnoses or identity labels. Store only when clearly useful and permitted.

## Memory lifecycle
1. Identify a candidate memory.
2. Check whether retention is permitted and useful.
3. Avoid retaining sensitive information unnecessarily.
4. Ask for confirmation where the product's consent policy requires it.
5. Store provenance, timestamp, and confidence where appropriate.
6. Retrieve only when relevant to the current request.
7. Allow user review, correction, and deletion.
8. Apply retention and deletion policies to derived indexes and backups.

## User controls
Users must be able to enable or disable memory, view stored memories, correct inaccurate memories, delete individual memories, clear all memories, delete conversations and associated derived data according to the retention policy, and understand what is stored and why.

## Data minimization
- Do not store every conversation as a permanent memory.
- Keep conversation history separate from long-term memory.
- Do not infer or store sensitive traits without a clearly justified and lawful basis.
- Do not use private conversations for model training by default.
- Keep analytics and product telemetry separate from identifiable conversation content.

## Retrieval
Memory retrieval should be relevance-based and permission-aware. A memory must not be injected merely because it exists. Prefer a small number of directly relevant memories with clear provenance.

## Deletion and retention
Deletion must cover primary records, search indexes, vector embeddings, caches, and downstream copies under BAO's documented retention policy. Backup deletion may follow a defined expiration window, which must be disclosed.

## Privacy principle
Personalization should make the experience more useful, not more invasive. The user must remain in control of their personal context.
