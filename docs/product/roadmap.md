# Product Roadmap

[برنامهٔ اجرایی و چک‌لیست پیشرفت بائو](plan.fa.md)

Checked items indicate implementation, not release approval. See the [validation checklist](../implementation.md). This roadmap is directional. Priorities should be revisited through user research, technical validation, and safety evaluation.

## Phase 0 — Product foundation
- [x] Establish product name and initial concept.
- [x] Define product philosophy and adaptive personality direction.
- [x] Draft product requirements and technical direction.
- [x] Define initial character design direction.
- [x] Establish initial safety and privacy principles.
- [x] Approve canonical BAO character render and visual identity.
- [x] Define initial brand assets and character motion states.
- [x] Define UX architecture for the responsive web MVP.
- [x] Establish initial UI design tokens and component rules.
- [x] Document the frontend foundation and API boundary proposal.
- [x] Record web-first client decision.
- [ ] Validate target audience and primary use cases.
- [ ] Produce a production-ready, consistent 3D model and full turnaround.
- [ ] Complete binary asset ingestion into the Git repository.

## Phase 1 — Conversational web MVP
- [x] Scaffold React + TypeScript + Vite application shell.
- [x] Implement initial RTL design tokens, typography, and responsive navigation.
- [x] Build local-demo conversation empty and basic message states.
- [x] Add automated production-build CI for the web app.
- [ ] Implement production streaming, error, and retry states against the API contract.
- [x] Build conversation history and settings screens.
- [x] Define and validate backend API and SSE contracts.
- [x] Implement authentication and user settings.
- [x] Implement provider-independent model gateway.
- [x] Implement conversation orchestration and adaptive response behavior.
- [x] Implement safety controls and evaluation harness.
- [ ] Add usage, latency, quality, and cost observability.
- [ ] Complete accessibility, privacy, and security review.

## Phase 2 — Context and memory
- [x] Extractive conversation summaries.
- [x] Opt-in long-term memory.
- [x] Memory review, correction, and deletion.
- [x] Relevance-based context retrieval.
- [ ] Privacy and retention tests.

## Phase 3 — Personal journey
- [x] User-defined goals.
- [x] Progress timeline.
- [x] Optional achievements.
- [x] Opt-in in-app follow-ups.
- [ ] Evaluate whether gamification improves user outcomes without creating pressure.

## Phase 4 — Rich interaction
- [x] Browser speech input and output.
- [ ] Voice validation on each native platform.
- [x] Image attachment and multimodal request handling.
- [ ] Verify image understanding with live vision aliases.
- [x] Sticker expressions and reduced-motion transitions.
- [ ] Production rig and contextual 3D animation.
- [x] Additional languages and accessibility improvements.

## Release gates
Do not release a phase solely because features are implemented. Require security review, privacy and deletion verification, scenario evaluation, safety review, reliability and cost testing, and clear user-facing capability disclosures.
