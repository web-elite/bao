# BAO UI Design System v1.0

**Status:** Initial visual tokens and component rules  
**Visual source:** Approved BAO character and generated brand direction  
**Initial locale:** Persian (Farsi), RTL

## 1. Design intent

BAO should feel warm, calm, capable, and modern. The character provides personality; the interface provides clarity. Avoid turning the whole product into a cartoon or a decorative mascot showcase.

## 2. Color tokens

The following values are initial design tokens sampled from the approved brand direction. Validate contrast in implementation before release.

| Token | Hex | Usage |
|---|---|---|
| Burgundy 700 | `#743B38` | Primary brand action, selected states |
| Burgundy 800 | `#5C2C2A` | Hover / pressed state |
| Cream 100 | `#F3E9D9` | Warm surface and brand background |
| Cream 50 | `#FCF8F1` | Main light canvas |
| Gold 400 | `#DEA678` | Small accent, illustration detail |
| Charcoal 900 | `#34312F` | Main text |
| Charcoal 600 | `#716A64` | Secondary text |
| Border | `#E7DDD0` | Dividers and control borders |
| Success | `#34765A` | Success status only |
| Warning | `#A66B22` | Warning status only |
| Danger | `#B54743` | Destructive action and error |

Dark mode must use separately validated surface and text tokens; do not simply invert the light palette.

## 3. Typography

- Use a Persian-capable sans-serif as the default UI family.
- Preferred initial stack: IRANYekanX where licensed and bundled by the application, with a robust system fallback.
- Use a separate Latin fallback for code, URLs, and technical identifiers.
- Body text: 14–16 px; comfortable line height 1.7–1.9 for Persian.
- Message content: 15–16 px on desktop, 15–17 px on mobile.
- Headings should be restrained; avoid oversized marketing typography inside the chat.
- Use tabular numerals for usage, dates, and technical values where supported.

## 4. Shape, spacing, and elevation

- Base spacing unit: 4 px.
- Common gaps: 8, 12, 16, 24, 32 px.
- Controls: 10–14 px radius.
- Message surfaces: 16–20 px radius.
- Large panels: 20–24 px radius.
- Use subtle borders before shadows.
- Keep elevation shallow; reserve stronger elevation for overlays and menus.
- Avoid excessive glassmorphism. A restrained translucent surface may be used for overlays only.

## 5. Core components

### Button
- Primary: burgundy fill with accessible text contrast.
- Secondary: neutral surface with border.
- Tertiary: text / icon action.
- Destructive: danger treatment and explicit confirmation where data loss is involved.
- Provide hover, pressed, focus, disabled, and loading states.

### Composer
- Multiline, auto-growing within a defined maximum height.
- Send action clearly separated from text.
- Stop-generation action replaces send while streaming.
- Preserve unsent text on network and provider errors.
- Support Enter to send and Shift+Enter for newline, with discoverable guidance.

### Message
- Clear speaker distinction without oversized chat bubbles.
- Keep long-form assistant responses readable.
- Place secondary actions quietly below or within message menus.
- Streaming cursor must not cause content layout shifts.

### Navigation
- Use icon plus text labels where space permits.
- Current destination must be distinguishable without color alone.
- Mobile navigation must not obscure the composer.

### Dialog and sheet
- Use for confirmation and focused settings.
- Trap focus, support Escape, and return focus to the trigger.
- Destructive dialogs must explain the consequence.

### Character placement
- Use the BAO mascot at welcome, empty, onboarding, and selected state moments.
- Keep it small or absent during long reading sessions.
- Never place a large mascot beside every assistant message.
- Use static expressions until the animation system is implemented.

## 6. Responsive breakpoints

| Range | Layout |
|---|---|
| < 640 px | Single-column mobile, history in sheet |
| 640–1023 px | Compact navigation and flexible conversation width |
| >= 1024 px | Desktop sidebar and centered conversation canvas |

## 7. Motion

- Prefer 150–220 ms for small interface transitions.
- Use 220–320 ms for sheets and dialogs.
- Avoid spring motion for serious or sensitive states.
- Respect `prefers-reduced-motion`.
- Character animation is governed by the separate Animation States specification.

## 8. Accessibility gates

- WCAG 2.2 AA contrast target.
- Keyboard access for every interactive element.
- Visible focus ring.
- Correct labels and accessible names for icon-only buttons.
- Screen-reader announcements for streaming completion and errors, without announcing every token.
- Touch targets should be at least 44 × 44 CSS px where practical.

## 9. Design governance

- Components consume tokens; avoid arbitrary one-off colors and radii.
- Keep content strings externalized for Persian and future English localization.
- Any new component must include loading, empty, disabled, error, and focus states where applicable.
- Validate color contrast and RTL behavior in real browser screenshots before release.
