# BAO

<p align="center">
  <strong>Your little life companion.</strong>
</p>

<p align="center">
  An adaptive AI companion that helps people understand what they are going through, explore their options, and find a way forward.
</p>

---

## What is BAO?

BAO is a character-led AI companion for the complicated, ordinary, and everything-in-between moments of life.

BAO is designed to do more than answer questions. It listens, asks thoughtful questions when needed, helps people see situations from a different angle, and turns overwhelming problems into realistic next steps.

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

BAO's mascot is a friendly, expressive 3D rice-dumpling-inspired character with glasses and subtle facial hair. The character is the brand itself: warm, thoughtful, clever, playful when appropriate, and calm when things get difficult.

The visual character may be light-hearted; the product must still treat serious situations with care.

## What BAO aims to help with

BAO is intended to support people across everyday life, including:

- Relationships, family, and communication
- Personal reflection and emotional challenges
- Work, career, and professional decisions
- Learning, productivity, and personal goals
- Everyday practical problems and decision-making
- Building habits, understanding patterns, and recognizing progress

This broad scope does not make BAO a medical, legal, or financial professional. High-stakes situations require appropriate boundaries and qualified human support.

## How it works

BAO is being designed around a modular AI experience:

1. **Conversation orchestration** understands the user's request and manages the interaction.
2. **Adaptive behavior** selects an appropriate conversational approach, such as listening, analysis, problem-solving, mentoring, or casual companionship.
3. **Context and memory** provide continuity when the user has chosen to enable it.
4. **Knowledge and reasoning support** help structure explanations and practical options.
5. **Safety boundaries** identify situations that require extra care or professional support.
6. **Evaluation** checks whether BAO is useful, respectful, accurate, and safe.

BAO will initially use existing language models through provider-independent integrations. The product's differentiation is its behavioral design, context handling, user experience, and evaluation system—not training a foundation model from scratch.

## Product status

BAO is in the product definition and early architecture stage. The repository currently documents the product vision, behavior, brand, technical direction, safety principles, and development roadmap. It is not yet a production-ready application.

See [the product documentation](docs/README.md) to explore the project.

## Technology direction

The current proposed stack is:

| Area | Direction |
|---|---|
| Backend | Laravel / PHP |
| Database | PostgreSQL |
| Semantic retrieval | pgvector |
| Cache and queues | Redis |
| Web client | React |
| Mobile client | React Native, subject to product validation |
| AI integration | Provider-independent orchestration layer |

These are architectural proposals, not claims about an implemented stack. Decisions may change as requirements are validated.

## Guiding idea

> Not here to fix you. Here to help you find your way.

---

**BAO** — Life gets easier together.
