# BAO App Icon and Avatar v1.0

**Status:** First export generated; final visual QA pending  
**Source direction:** Approved BAO canonical character  
**Exports:** 1024 × 1024 PNG

## Deliverables

| File | Intended use | Notes |
|---|---|---|
| `bao-app-icon-1024.png` | App icon / launcher source | Square cream field, burgundy rounded frame, BAO upper-body crop |
| `bao-avatar-1024.png` | Profile and chat avatar source | Face-forward crop in a circular-safe composition |

## Usage guidance

- Use the 1024 px PNG as the high-resolution master.
- Generate smaller platform-specific sizes from the master rather than upscaling.
- Keep the face and glasses inside the safe area for circular crops.
- Do not bake text into the icon.
- Verify appearance at 48 px, 64 px, 128 px, and 256 px before release.
- Platform launchers may apply their own masks; keep important details away from the outer edge.

## Status and limitation

These are first-pass exports derived from the current approved visual direction and sticker artwork. They are not yet a substitute for assets rendered from a finalized, rigged 3D model.

The generated PNGs are included in the companion asset archive. The current connected GitHub file-writing interface can create text files and Git blobs, but does not provide a direct binary upload path from the generated image files in this workflow. Therefore the PNG/WebP binaries are not represented as committed repository files yet; this document records their names and intended use without pretending they are already in Git.
