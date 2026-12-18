# BAO Brand Assets

This directory is the source-of-truth index for approved and in-progress visual assets.

## Canonical identity

- Canonical character: see [Character Bible](../character-bible.md).
- Character turnaround: concept reference; verify against the canonical render before treating it as production geometry.
- Sticker pack: see [Sticker Pack v1.0](../sticker-pack.md).
- App icon and avatar: see [App Assets v1.0](../app-assets.md).
- Motion states: see [Animation States v1.0](../animation-states.md).

## Asset folders

| Folder | Contents | Status |
|---|---|---|
| `character/` | Canonical render, turnaround, expression and pose sheets | Reference assets; source files to be consolidated |
| `stickers/` | 12 individual transparent sticker PNG/WebP exports and contact sheet | First pack generated; visual QA pending |
| `app/` | 1024 px masters and 512 / 256 / 128 / 64 / 32 px app icon and avatar exports | First exports generated; small-size QA pending |
| `motion/` | Storyboards, motion references and future animation exports | Specification drafted |

## File naming

Use lowercase kebab-case and include a sequence number for ordered sets:

- `bao-character-canonical-v1.png`
- `bao-turnaround-v1.png`
- `bao-sticker-01-wave.webp`
- `bao-app-icon-1024.png`
- `bao-avatar-1024.png`
- `bao-motion-listening-storyboard-v1.png`

## Binary asset delivery note

The companion asset archive contains the generated sticker PNG/WebP files, contact sheet, app icon, avatar, and resized platform exports. The connected GitHub writing interface in this workflow does not expose a direct binary upload from generated files, so those binary assets are not yet committed in this repository. Their specifications and canonical naming are tracked here; do not treat a documented filename as proof that the binary exists in Git.

## Asset governance

- Never overwrite the canonical reference silently.
- Keep generated source masters separate from platform exports.
- Record generation / editing provenance and the canonical reference version.
- Inspect transparency, crop, and small-size readability.
- Prefer one canonical model for all future 3D poses and animation.
