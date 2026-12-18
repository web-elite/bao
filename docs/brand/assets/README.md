# BAO Brand Assets

This directory is the source-of-truth index for approved and in-progress visual assets.

## Canonical identity

- Canonical character: see [Character Bible](../character-bible.md).
- Character turnaround: concept reference; verify against the canonical render before treating it as production geometry.
- Sticker pack: see [Sticker Pack v1.0](../sticker-pack.md).
- Motion states: see [Animation States v1.0](../animation-states.md).

## Asset folders

| Folder | Contents | Status |
|---|---|---|
| `character/` | Canonical render, turnaround, expression and pose sheets | Reference assets; source files to be consolidated |
| `stickers/` | Individual transparent sticker exports and contact sheets | First pack generated; visual QA pending |
| `app/` | App icon, avatar, onboarding and empty-state art | Planned |
| `motion/` | Storyboards, motion references and future animation exports | Specification drafted |

## File naming

Use lowercase kebab-case and include a sequence number for ordered sets:

- `bao-character-canonical-v1.png`
- `bao-turnaround-v1.png`
- `bao-sticker-01-wave.webp`
- `bao-app-icon-1024.png`
- `bao-motion-listening-storyboard-v1.png`

## Asset governance

- Never overwrite the canonical reference silently.
- Keep generated source masters separate from platform exports.
- Record generation / editing provenance and the canonical reference version.
- Inspect transparency, crop, and small-size readability.
- Prefer one canonical model for all future 3D poses and animation.
