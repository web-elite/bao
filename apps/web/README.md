# BAO Web Prototype

Persian-first, RTL responsive frontend prototype for BAO.

## Requirements

- Node.js 20.19+ or 22.12+
- npm

## Run locally

```bash
npm install
npm run dev
```

## Production build

```bash
npm run build
npm run preview
```

## Current scope

This is an interactive UI prototype using local in-memory demo data. It does **not** connect to authentication, a database, Laravel, or an LLM provider. Messages are not sent to a server and disappear on refresh.

The small SVG character mark in this prototype is a temporary interface placeholder, not a replacement for the approved 3D BAO character reference.\n\nThe prototype currently demonstrates:
- Responsive conversation layout
- New conversation and local conversation history
- Example prompt selection
- Composer and local demonstration responses
- RTL layout and keyboard-friendly controls

See the product UX architecture and frontend foundation plan in the repository documentation before integrating a real backend.
