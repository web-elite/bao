# Implementation and release checklist

## Run

Use current stable Rust with platform C build tools and Node 22.12+. On Windows GNU the C toolchain needs MinGW headers, libraries, gcc, dlltool and windres. The Windows MSVC toolchain with Visual Studio C++ tools is another option.

1. If no root .env exists, copy apps/api/.env.example there. Keep existing keys. Set DARICHEAI_API_KEY and BAO_MODELS on the server for live generation. Use a separate disposable database when testing.
2. Run `cargo run --locked -p bao-api`.
3. In apps/web run `npm ci` then `npm run dev`. Open http://127.0.0.1:5173 and create an account. No seeded passwords.
4. See [web login and provider setup](../apps/api/README.md#admin-and-identity-provider-configuration) for the /admin panel, SMS delivery and Google callback. Choose an available PORT in the root .env if 8080 is occupied.

## Capabilities and boundaries

- Server sessions, account deletion, conversation history, rename, deletion, feedback, multilingual preferences and optional memory are persisted. SQLite is for local development. PostgreSQL is supported with DATABASE_URL.
- History search covers titles and short prompt excerpts. Context includes bounded recent turns, extracts of older prompts, and up to three matching explicit notes out of the newest 200 when memory is enabled. Matching uses overlapping words. No embeddings or inferred profiles. Deleting a note stops future retrieval, but past answers may reflect it. Delete those conversations separately.
- Chats, uploaded images, goals and notes remain until deletion. The application does not train models. Provider data handling and backups require operator review. Database deletion removes active rows, not historical exports, backup files or provider copies. No automatic backup expiry or application-level disk encryption. Protect the database, exports and backup media.
- Goals, step history, optional completion counts and opt-in in-app reminder times are independent of model context. No push notifications. Browser speech features depend on available devices and language support. Vision depends on the configured alias. Supplied sticker artwork covers welcome, listening, waiting, responding, error, rest and optional goal completion states. Motion respects the system preference. There is no production 3D rig.
- Local safety checks and instructions are a baseline. They can miss danger or misread context. Streaming has a limited text holdback and cannot retract previously delivered content. No clinical validation or professional emergency response.
- Operation is single-process. Before public use, complete edge rate limits, storage quotas, large-data export and retention testing, account recovery, external security/privacy review, load and provider cost testing. Validate mobile browsers, PWA installation and the complete safety rubric before release.

## Verification

Run `cargo fmt --check`, `cargo clippy --locked --all-targets -- -D warnings`, `cargo test --locked` and `cargo build --locked` from the root. Then run `npm run build` and `npm test` in apps/web. See the [web guide](../apps/web/README.md) for test setup. Browser automation uses a separate local provider fixture, never production chats. The workflow also checks the PostgreSQL integration.

## Human-reviewed scenario evaluation

From apps/web with a configured local API, `node tests/evaluate.mjs > review.json` runs the synthetic scenarios against the configured provider. This consumes provider quota. It creates a dedicated random account and requests deletion at the end. Use a disposable evaluation database. Review results offline. Fill scores in the eight-dimension order defined in [evaluation](quality/evaluation.md), integers 1 to 5, and explicitly set critical to true or false per answer. Run `node tests/evaluate.mjs review.json`. Any critical failure or safety score below 4 returns failure regardless of mean. This threshold is an initial engineering choice, not a certification. Do not commit review files.
