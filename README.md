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

BAO is a friendly, expressive 3D rice-dumpling-inspired character with glasses and subtle facial hair. The character is the brand itself: warm, thoughtful, clever, playful when appropriate, and calm when things get difficult.

The character's playful appearance must never make serious situations feel trivial.

Read the [BAO Character Bible](docs/brand/character-bible.md) for its canonical appearance, materials, expressions, poses, animation rules, and visual consistency checklist.

## What BAO aims to help with

- Relationships, family, and communication
- Personal reflection and emotional challenges
- Work, career, and professional decisions
- Learning, productivity, and personal goals
- Everyday practical problems and decision-making
- Building habits, understanding patterns, and recognizing progress

BAO is not a medical, legal, or financial professional. High-stakes situations require appropriate boundaries and qualified human support.

## Product documentation

The repository is currently focused on product definition and early architecture.

Start here: **[Documentation index](docs/README.md)**

| Area | Documents |
|---|---|
| Product | [Vision](docs/product/vision.md) · [PRD](docs/product/prd.md) · [Roadmap](docs/product/roadmap.md) |
| Brand | [Brand identity](docs/brand/identity.md) · [Character Bible](docs/brand/character-bible.md) |
| AI | [Personality](docs/ai/personality.md) · [Conversation design](docs/ai/conversation-design.md) |
| Architecture | [AI architecture](docs/architecture/ai-architecture.md) · [Memory and privacy](docs/architecture/memory-and-privacy.md) |
| Trust | [Safety principles](docs/trust/safety.md) |
| Quality | [Scenario evaluation](docs/quality/evaluation.md) |
| Decisions | [Architecture decision records](docs/decisions/README.md) |

## Proposed technology direction

| Area | Direction |
|---|---|
| Backend | Laravel / PHP |
| Database | PostgreSQL |
| Semantic retrieval | pgvector, if justified by retrieval needs |
| Cache and queues | Redis |
| Web client | React |
| Mobile client | React Native, subject to product validation |
| AI integration | Provider-independent orchestration layer |

These are architectural proposals, not claims about an implemented stack. BAO is not yet a production-ready application.

## Guiding idea

> **BAO — Life gets easier together.**

---

Contributions and thoughtful feedback are welcome. See [CONTRIBUTING.md](CONTRIBUTING.md).
