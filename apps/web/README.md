# BAO web

Use Node.js 22.12+ and npm. Start the [API](../api/README.md) first. Here run `npm ci` and `npm run dev`. Open http://127.0.0.1:5173. Vite forwards /api to the loopback PORT in the root .env file, defaulting to 8080. Restart both processes after changing PORT. Keep VITE_BAO_ORIGIN unset for same-origin browser sessions. Set it only to an HTTPS BAO API origin for a separate deployment. Cross-origin clients keep a bearer in memory and require sign-in after a reload.

Run `npm run build` for the production bundle. Serve dist with a fallback to index.html for navigation routes and proxy /api to the Rust process. No provider key belongs in a browser environment.

Open /admin using the separate administrator token to manage Melipayamak and Google. See [server setup](../api/README.md#admin-and-identity-provider-configuration). Keep /auth/google/callback on the web origin. The sign-in page offers only configured methods. For initial registration each method also asks for backup credentials.

Settings offers System, Dawn, Night, Gothic, Code, Frost, Jungle, Rain blue and Sunset. Choosing a mood immediately saves it to the account. Chat transitions and ambient effects respect reduced motion. Scrolling up pauses automatic following of streamed responses.

For browser tests build the Rust binary and web assets first, then `npm test`. Local tests use installed Chrome. CI uses Playwright Chromium. Ports 5178, 8091 and 8092 must be free and excluded from network proxies. The suite starts an isolated SQLite API and a synthetic streaming fixture. BAO_TEST_DATABASE optionally selects a disposable PostgreSQL database. Never point it at real data.

Keyboard controls include Ctrl/Cmd K for a new chat, Enter to send and Shift Enter to insert a newline. Voice input is offered when supported by the browser and asks for consent. Voice output uses available device voices. Image attachments require a text prompt. In-app reminders are checked while signed in.

## Installation

Serve the app at the origin root over HTTPS or loopback. Keep /sw.js, /manifest.webmanifest and /offline.html available as static files. Install BAO from the sidebar after signing in. On iOS use Safari’s Share menu and Add to Home Screen. The service worker caches only a disconnected page and its icon. Login, history, model discovery and chat require network access.

## Interface components

The application integrates [Farsify](https://github.com/mmdju/farsify/tree/73d4390dac2a87738936b743c85830962025f8f6/components) source components under src/farsify: bounce-sidebar, thought-line, magnet, spotlight-card, squish-switch, counter, glare-hover, toast-stack, lattice-loader, notification-bell and profile-card. The [FCL 1.0 license](src/farsify/LICENSE.md) covers those components and is distributed at /FARSIFY-LICENSE.md. Local changes adapt navigation icons, accessible list markup, spotlight colors, toast width/dismiss callbacks and BAO palette overrides. Tailwind utilities scan only this directory. Shared surfaces and controls live in src/Surface.tsx and src/design.css. Preserve the theme tokens, RTL and LTR navigation, and reduced-motion behavior when editing them.

### Voice in chat

Use HTTPS or localhost. The microphone menu prepares Persian or English
[TinyASR](https://github.com/dkaraush/tinyasr) on request. The browser fetches
the WASM runtime, Silero VAD and the selected compressed model from the upstream
GitHub Pages site. The worker verifies SHA-256 before use and stores these files
in Cache Storage. If upstream changes, verify the release and refresh the hashes
in src/asr.worker.ts together. Allow that host in connect-src and WebAssembly
execution in any deployment CSP. Clearing site data removes downloaded models.

Recordings stop after 60 seconds. Audio stays in the browser. The transcript
is an editable draft. Read-aloud uses speechSynthesis separately and availability
of Persian voices depends on the device. Some system voices use online services.
