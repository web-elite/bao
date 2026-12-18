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

The client strategy is a Persian-first React application shared by web and Tauri 2 desktop/mobile builds. Its UX is designed around a calm conversation surface, accessible navigation, user-controlled privacy, and an adaptive assistant that does not force users into predefined modes.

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

The repository now includes an interactive Persian RTL frontend prototype in `apps/web`, alongside product definition, brand production, and early architecture. The prototype uses local demo responses only and is not connected to a backend or AI provider.

Start here: **[Documentation index](docs/README.md)**

Run the UI prototype from `apps/web` with `npm install && npm run dev`. See [apps/web README](apps/web/README.md) for details.

| Area | Documents |
|---|---|
| Product | [Vision](docs/product/vision.md) · [PRD](docs/product/prd.md) · [UX architecture](docs/product/ux-architecture.md) · [Roadmap](docs/product/roadmap.md) |
| Brand | [Identity](docs/brand/identity.md) · [Character Bible](docs/brand/character-bible.md) · [Asset Library](docs/brand/assets/README.md) |
| Character production | [Sticker Pack](docs/brand/sticker-pack.md) · [Animation States](docs/brand/animation-states.md) |
| Design | [UI Design System](docs/design-system/README.md) |
| AI | [Personality](docs/ai/personality.md) · [Conversation design](docs/ai/conversation-design.md) |
| Architecture | [AI architecture](docs/architecture/ai-architecture.md) · [Rust backend](docs/architecture/rust-backend.md) · [API contract](docs/architecture/api-contract.md) · [Tauri client](docs/architecture/tauri-client.md) · [Frontend plan](docs/architecture/frontend-foundation.md) · [Memory and privacy](docs/architecture/memory-and-privacy.md) |
| Trust | [Safety principles](docs/trust/safety.md) |
| Quality | [Scenario evaluation](docs/quality/evaluation.md) |
| Decisions | [Architecture decision records](docs/decisions/README.md) · [ADR-0005 Tauri 2](docs/decisions/0005-tauri-cross-platform-client.md) |

## Proposed technology direction

| Area | Direction |
|---|---|
| Backend | Rust + Axum |
| Database | PostgreSQL |
| Semantic retrieval | pgvector, if justified by retrieval needs |
| Cache and queues | Redis |
| Web client | React + TypeScript + Vite |
| Desktop / mobile | Tauri 2 using the shared React frontend |
| AI integration | Rust API → Dariche AI OpenAI-compatible gateway → OmniRoute routing |

The initial Rust/Axum provider gateway is implemented in `apps/api` and configured for `https://api.daricheai.ir/v1`. Model aliases are passed through unchanged; routing belongs to Dariche AI / OmniRoute. The web client remains a local mock prototype and is not yet connected to the API. Tauri 2 is the accepted cross-platform packaging direction, with its shell not scaffolded yet. BAO is not production-ready.

## Guiding idea

> **BAO — Life gets easier together.**

---

Contributions and thoughtful feedback are welcome. See [CONTRIBUTING.md](CONTRIBUTING.md).
