# BAO Animation States v1.0

**Status:** Motion design specification  
**Character source:** Approved BAO canonical reference  
**Scope:** App micro-interactions and future 3D animation

## Motion philosophy

BAO should feel present, attentive, and alive without competing with the conversation. Motion is restrained, readable, and context-aware. The character is a companion, not a constantly animated notification.

## Core state machine

| State | Entry condition | Visual behavior | Exit condition |
|---|---|---|---|
| idle | No active response | Subtle breathing, tiny occasional blink | User input or app event |
| listening | User is speaking / composing | Gentle forward attention, occasional blink | Input ends |
| thinking | Model is preparing a response | Small gaze shift, slight head tilt, restrained hand-to-chin pose | Response begins or fails |
| speaking | Response is being delivered | Minimal mouth movement, small natural head motion | Response ends |
| acknowledging | Input received | Brief nod or small smile | Transition to listening / thinking |
| success | User completes a self-defined step | Short celebratory bounce or small fist raise | 1–1.5 second settle |
| concerned | Serious or vulnerable context | Still posture, softened brows, attentive gaze | Context changes |
| error | BAO cannot complete an action | Small apologetic expression, no comic failure gag | Retry / recovery |
| sleeping | App is in an intentional rest / empty state | Calm seated pose, very subtle breathing | User returns |

## Timing guidance

These are starting design targets, to be validated in implementation:

- Idle breathing: 4–6 second loop, very low amplitude.
- Blink: 120–180 ms, irregular intervals; avoid mechanical repetition.
- Listening transition: 250–400 ms.
- Thinking transition: 300–500 ms.
- Acknowledgement: 400–650 ms.
- Success accent: 700–1,200 ms, then settle.
- Reduced-motion mode: replace loops with static poses and use short opacity / position transitions only.

## State transition rules

1. Avoid abrupt jumps between unrelated poses; use a neutral settle pose as a bridge.
2. Do not play celebration animation for serious or emotionally sensitive conversations.
3. Do not show a sleeping pose while the user is waiting for an answer.
4. Keep glasses, facial hair, jacket, crown folds, and body proportions stable.
5. Animation must not block reading, typing, scrolling, or accessibility controls.
6. Never use motion to imply that BAO has human feelings, needs, or dependence on the user.

## First storyboard set

### A. Listening
1. Neutral idle.
2. Eyes orient toward the user.
3. Small forward lean.
4. Hold attentive pose with subtle blink.
5. Return to neutral when input ends.

### B. Thinking
1. Acknowledge input with a tiny nod.
2. Gaze shifts slightly upward.
3. Head tilts a few degrees.
4. Hand rises to chin only if the chosen rig supports it cleanly.
5. Settle into speaking pose.

### C. Success
1. Receive completion event.
2. Small anticipation dip.
3. Gentle upward bounce / fist raise.
4. Brief warm smile.
5. Return to neutral.

### D. Error recovery
1. Stop the previous motion cleanly.
2. Brief apologetic expression.
3. Show the product's textual explanation separately from the character.
4. Return to listening / retry state.

## Implementation handoff

The first release can use static pose assets and simple UI transitions. A rigged 3D model is not a prerequisite for the conversational MVP. When a 3D rig is introduced, use one canonical mesh and named animation clips matching the states above.
