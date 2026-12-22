# BAO Documentation

[Current implementation and validation](implementation.md)

Welcome to the product and engineering documentation for **BAO**, an adaptive AI companion designed to help people understand situations, explore options, and move forward.

> **Guiding idea:** Not here to fix you. Here to help you find your way.

## Product
- [Product vision](product/vision.md)
- [Product requirements (PRD)](product/prd.md)
- [UX architecture](product/ux-architecture.md)
[برنامهٔ اجرایی و چک‌لیست پیشرفت بائو](product/plan.fa.md)

- [Product roadmap](product/roadmap.md)

## Brand and character production
- [Brand identity](brand/identity.md)
- [Character Bible](brand/character-bible.md)
- [Brand asset library](brand/assets/README.md)
- [Sticker Pack v1.0](brand/sticker-pack.md)
- [App Icon and Avatar](brand/app-assets.md)
- [Animation States v1.0](brand/animation-states.md)
- [UI Design System](design-system/README.md)

## AI behavior and experience
- [AI personality specification](ai/personality.md)
- [Conversation and problem-solving framework](ai/conversation-design.md)
- [AI system architecture](architecture/ai-architecture.md)
- [Rust backend architecture](architecture/rust-backend.md)
- [API contract](architecture/api-contract.md)
- [Frontend foundation plan](architecture/frontend-foundation.md)
- [Memory and personalization](architecture/memory-and-privacy.md)
- [Safety and trust](trust/safety.md)

## Quality and decisions
- [Scenario library and evaluation](quality/evaluation.md)
- [Architecture decision records](decisions/README.md)

## Project status
The React web app in `apps/web` connects to a Rust product API in `apps/api`. Accounts, settings, history, feedback, memory and goals persist in SQL. Live AI requires server-side provider configuration.

## Documentation principles
- Keep product promises separate from implemented capabilities.
- Mark assumptions and proposals clearly.
- Prefer user autonomy, privacy, and safety over engagement metrics.
- Update the relevant document when a product decision changes.
