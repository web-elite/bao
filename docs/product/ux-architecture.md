# BAO UX Architecture v1.0

**Status:** Proposed MVP experience architecture  
**Platform:** Responsive web application, mobile-first behavior  
**Initial locale:** Persian (Farsi), RTL  
**Product scope:** General-purpose adaptive AI companion

## 1. Experience goals

1. Make starting a useful conversation feel effortless.
2. Keep BAO's personality warm without making the interface childish.
3. Support practical tasks and emotionally sensitive conversations equally well.
4. Keep the user in control of conversation history, memory, and follow-up.
5. Keep the primary reading and writing surface calm and distraction-free.

## 2. Information architecture

### Primary navigation

| Destination | Purpose | MVP |
|---|---|---|
| New conversation | Start a fresh chat | Yes |
| Conversation history | Find and continue previous chats | Yes |
| Saved items | User-saved responses or useful outputs | Later |
| Journeys | Optional user-defined goals and progress | Later |
| Settings | Profile, appearance, privacy, memory, language | Yes |
| Help and feedback | Explain capabilities and collect feedback | Yes |

Do not add a social feed, public profile, leaderboard, streak counter, or forced daily check-in.

### Application shell

**Desktop**
- Compact left navigation rail / sidebar with new-chat action and recent conversations.
- Main conversation canvas with a readable maximum content width.
- Header with current conversation title and contextual actions.
- Account and settings entry in the lower navigation area.
- No persistent right sidebar in the MVP; preserve width for the conversation.

**Mobile**
- Single-column conversation canvas.
- Conversation history and settings open as separate sheets or routes.
- Composer remains reachable above the software keyboard.
- Respect safe areas and avoid fixed controls that cover the last message.

## 3. Core screens

### A. Welcome / first-run
- BAO avatar and a short, plain-language product promise.
- One primary action: start chatting.
- Brief capability and limitation disclosure.
- Link to privacy information.
- Do not require a long personality quiz before the first conversation.

### B. New conversation
- Calm empty state with BAO avatar.
- Open-ended invitation, not a diagnosis-like menu.
- Optional example prompts across different categories: solve a practical issue, think through a decision, learn something, or talk something out.
- Prompt suggestions are optional and disappear after the first user message.

### C. Conversation
- User and BAO messages have clear visual distinction.
- BAO responses support streaming without layout jumps.
- Composer supports multiline text, send, stop generation, and keyboard shortcuts.
- Message actions: copy; retry/regenerate where safe; optional helpful/not-helpful feedback.
- Conversation title can be edited; automatic title generation must be correctable.
- Show a clear retry state when generation fails. Never silently lose a user's draft.
- Do not show artificial typing indicators that imply human presence.

### D. Conversation history
- Search and recent conversations.
- Rename and delete actions.
- Clear empty, loading, and error states.
- Deletion confirmation explains what will be deleted.

### E. Settings and privacy
- Profile and language.
- Appearance: system / light / dark.
- Memory: enabled / disabled, explain what it means.
- Memory review and deletion controls when memory ships.
- Data export and account deletion entry points.
- Privacy explanation in plain language.

## 4. Conversation interaction patterns

### First response
BAO should respond directly to the user's request. It must not force a multi-step framework or ask a question when the request can already be answered.

### Clarifying questions
- Ask one question at a time when an answer materially changes the response.
- Preserve the user's draft and context while waiting.
- Offer a useful partial answer if possible.

### Long answers
- Use headings, lists, and structured content only when they improve scanning.
- Keep the message column comfortable to read.
- Avoid excessive cards, badges, decorative gradients, or repeated summaries.

### Sensitive conversations
- Reduce decorative motion.
- Use calm, direct language.
- Never celebrate or gamify distress.
- Make human support and emergency guidance easy to find when needed.

## 5. Adaptive behavior in the interface

The UI should not expose internal AI strategies such as Listener, Analyst, or Problem Solver as modes the user must select. Adaptation happens in the conversation. Users may optionally adjust stable preferences such as response length, directness, or use of humor in settings.

The character may change expression based on interaction state, but it must not imply emotional dependency, sadness when the user leaves, or human-like needs.

## 6. Accessibility and localization

- Initial Persian experience is RTL throughout, including navigation, message alignment, menus, and form controls.
- Use semantic landmarks and keyboard-operable controls.
- Visible focus states and sufficient contrast.
- Respect reduced-motion preferences.
- Do not rely on color alone for status.
- Support browser zoom and dynamic text sizing.
- Prepare all UI strings for localization; do not hardcode text inside components.

## 7. States required for each screen

Every screen must define: initial, loading, success, empty, error, offline / reconnecting, and permission-denied states where relevant.

## 8. MVP acceptance criteria

- A new user can start a conversation without completing a questionnaire.
- A returning user can find and continue a previous conversation.
- Streaming output does not block navigation or editing the draft.
- Users can stop generation and retry after recoverable errors.
- Conversation deletion is explicit and understandable.
- Privacy and memory settings are discoverable.
- Layout works at 360 px mobile width and common desktop widths.
- RTL and keyboard navigation are tested.
- Reduced-motion mode is respected.

## 9. Explicitly deferred

Voice, image uploads, live character animation, goal journeys, reminders, public sharing, and third-party integrations are not required for the first conversational web MVP.
