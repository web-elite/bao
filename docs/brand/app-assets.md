# BAO App Icon and Avatar v1.0

**Status:** First exports generated; final visual QA pending  
**Source direction:** Approved BAO canonical character  
**Master size:** 1024 × 1024 PNG

## Deliverables

| Asset family | Files | Intended use |
|---|---|---|
| App icon | `bao-app-icon-1024.png`, plus 512 / 256 / 128 / 64 / 32 px exports | App launcher, web app icon, favicon |
| Avatar | `bao-avatar-1024.png`, plus 512 / 256 / 128 / 64 / 32 px exports | Profile, chat, user-facing assistant identity |

## Usage guidance

- Use the 1024 px PNG as the high-resolution master.
- Smaller exports are resized from the master, not upscaled.
- Keep the face and glasses inside the safe area for circular crops.
- Do not bake text into the icon.
- Verify appearance at 32 px, 48 px, 64 px, 128 px, and 256 px before release.
- Platform launchers may apply their own masks; keep important details away from the outer edge.

## Status and limitation

These are first-pass exports derived from the current approved visual direction and sticker artwork. They are not yet a substitute for assets rendered from a finalized, rigged 3D model.

The generated PNGs are included in the companion asset archive. The current connected GitHub file-writing interface can create text files and Git blobs, but does not provide a direct binary upload path from the generated image files in this workflow. Therefore the PNG/WebP binaries are not represented as committed repository files yet; this document records their names and intended use without pretending they are already in Git.
