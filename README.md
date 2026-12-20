# BAO

<p align="center">
  <strong>Your little life companion.</strong>
</p>

<p align="center">
  An adaptive AI companion that helps people understand what they are going through, explore their options, and find a way forward.
</p>

<p align="center">
  <em>Not here to fix you. Here to help you find your way.</em>
</p>

---

## What is BAO?

BAO is a character-led AI companion for the complicated, ordinary, and everything-in-between moments of life.

BAO does more than answer questions. It listens, asks thoughtful questions when needed, helps people see situations from a different angle, and turns overwhelming problems into realistic next steps.

Sometimes people need a practical solution. Sometimes they need a different perspective. Sometimes they simply need space to talk. BAO adapts to the person and the moment.

**The goal is not to make decisions for people. It is to help them make their own decisions with more clarity.**

## Product principles

- **Understand before solving.** Explore the situation before jumping to advice.
- **Ask, don't assume.** Treat interpretations as hypotheses, not facts.
- **Make things simpler.** Prefer realistic, low-friction next steps.
- **Adapt to the person.** Adjust tone, depth, and interaction style to the user's needs.
- **Respect autonomy.** Support people without pressure, judgment, or emotional dependency.
- **Be honest about limits.** BAO is an AI companion, not a replacement for qualified professional or emergency support.

## The BAO character

BAO is a friendly, expressive 3D rice-dumpling-inspired character with dark rectangular glasses, subtle facial hair, and a burgundy jacket. The approved canonical render is the source of truth for its identity.

- [Character Bible](docs/brand/character-bible.md)
- [Sticker Pack v1.0](docs/brand/sticker-pack.md)
- [Animation States v1.0](docs/brand/animation-states.md)
- [Brand asset library](docs/brand/assets/README.md)

The character's playful appearance must never make serious situations feel trivial.

## Product experience

The client strategy is a Persian-first React application for responsive browsers and PWA installation. Its UX is designed around a calm conversation surface, accessible navigation, user-controlled privacy, and an adaptive assistant that does not force users into predefined modes.

- [UX architecture](docs/product/ux-architecture.md)
- [UI Design System](docs/design-system/README.md)
- [Frontend foundation plan](docs/architecture/frontend-foundation.md)

## What BAO aims to help with

- Relationships, family, and communication
- Personal reflection and emotional challenges
- Work, career, and professional decisions
- Learning, productivity, and personal goals
- Everyday practical problems and decision-making
- Building habits, understanding patterns, and recognizing progress

BAO is not a medical, legal, or financial professional. High-stakes situations require appropriate boundaries and qualified human support.

## Product documentation

The Persian and English React client connects to the Rust product API. See [implementation and release checklist](docs/implementation.md) for current capabilities and limits.

Start here: **[Documentation index](docs/README.md)**

Run `cargo run --locked -p bao-api` from the root, then `npm ci` and `npm run dev` from `apps/web`. Live generation requires server-side DARICHEAI_API_KEY and BAO_MODELS. For one-command Docker and aaPanel deployment, see [Docker deployment](docs/deploy/docker.md).

| Area | Documents |
|---|---|
| Product | [Vision](docs/product/vision.md) · [PRD](docs/product/prd.md) · [UX architecture](docs/product/ux-architecture.md) · [Roadmap](docs/product/roadmap.md) |
| Brand | [Identity](docs/brand/identity.md) · [Character Bible](docs/brand/character-bible.md) · [Asset Library](docs/brand/assets/README.md) |
| Character production | [Sticker Pack](docs/brand/sticker-pack.md) · [Animation States](docs/brand/animation-states.md) |
| Design | [UI Design System](docs/design-system/README.md) |
| AI | [Personality](docs/ai/personality.md) · [Conversation design](docs/ai/conversation-design.md) |
| Architecture | [AI architecture](docs/architecture/ai-architecture.md) · [Rust backend](docs/architecture/rust-backend.md) · [API contract](docs/architecture/api-contract.md) · [Frontend plan](docs/architecture/frontend-foundation.md) · [Memory and privacy](docs/architecture/memory-and-privacy.md) |
| Trust | [Safety principles](docs/trust/safety.md) |
| Quality | [Scenario evaluation](docs/quality/evaluation.md) |
| Decisions | [Architecture decision records](docs/decisions/README.md) |
| Operations | [Docker deployment](docs/deploy/docker.md) |

## Proposed technology direction

| Area | Direction |
|---|---|
| Backend | Rust + Axum |
| Database | PostgreSQL |
| Semantic retrieval | pgvector, if justified by retrieval needs |
| Cache and queues | Redis |
| Web client | React + TypeScript + Vite |
| AI integration | Rust API → Dariche AI OpenAI-compatible gateway → OmniRoute routing |

The Rust service persists account data in PostgreSQL or local SQLite. Web deployment, safety evaluation and release review remain pending.

## Guiding idea

> **BAO — Life gets easier together.**

---

Contributions and thoughtful feedback are welcome. See [CONTRIBUTING.md](CONTRIBUTING.md).
