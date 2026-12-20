# BAO API

Run from the repository root with stable Rust and a C compiler for bundled SQLite.
If the root .env file is missing, copy apps/api/.env.example there. Keep existing keys when adding provider variables. Process environment variables take precedence over .env. Run `cargo run --locked -p bao-api`. The server binds to 127.0.0.1 on PORT (default 8080). Check GET /health. Use the web dev server on port 5173.

The default SQLite file is bao.sqlite in the current directory. For PostgreSQL use DATABASE_URL pointing to a dedicated database with permission to create tables and indexes. Startup applies the idempotent schema in src/schema.sql. Back up existing deployments before schema changes. No connection to Redis is required.

Set DARICHEAI_API_KEY and BAO_MODELS (comma-separated allowed aliases, first is default) on the server only. The base URL ends in /v1. Use a vision-enabled alias for images. The provider must support OpenAI-style streaming and the [DONE] terminator. Without a provider the product can save messages for retry and show local danger guidance. It does not generate simulated replies.

BAO_DAILY_LIMIT is the maximum number of provider attempts per account per UTC day. Failed and interrupted calls can incur upstream charges. No automatic retries. The optional operator gateway requires a separate BAO_GATEWAY_TOKEN of at least 32 characters. Keep it off the public ingress.

Production requires a same-origin HTTPS reverse proxy for /api/v1 with buffering disabled, BAO_SECURE_COOKIE=true, exact BAO_ORIGINS, encrypted storage, managed secrets, backup expiry and edge abuse controls. Do not expose the development server. Rate counters are process-local and the registration throttle sees the proxy IP. Use a trusted ingress and revisit these limits before scaling. Logs contain response sizes, latency and provider usage when available. No prompt or completion logging.

## Admin and identity provider configuration

Set BAO_ADMIN_TOKEN and BAO_SETTINGS_KEY to **independent** secrets. Generate each using 32 random bytes encoded as standard Base64. For example, run `openssl rand -base64 32` twice on a trusted host. The token must contain at least 32 characters. The settings key must decode to exactly 32 bytes. Keep it with the server secrets and back it up separately. Losing it prevents reading saved settings. Rotate the admin token separately and restart the API when changing environment variables.

Open the standalone /admin page and enter BAO_ADMIN_TOKEN. The panel holds this token in memory until closed or unmounted. Restrict panel access at the ingress and redact login request bodies, cookies, authorization headers, X-BAO-Admin and callback query strings from logs. The panel shows aggregate usage and model configuration. Each provider can be saved and enabled independently. Leaving a secret blank keeps its previous value. Disabling a provider retains its settings. Changes apply immediately. Saved values use AES-256-GCM in the database with a fresh nonce and provider name as authenticated data. Saved rows override provider environment defaults even when disabled. Enabled means configured locally. Check real delivery and sign-in using an authorized test account before rollout.

### Melipayamak

Enter the username, web service API key or password, and either a sender number or an approved template ID. A template takes precedence and must accept a single code parameter. Initial environment values use MELIPAYAMAK_USERNAME, MELIPAYAMAK_PASSWORD, MELIPAYAMAK_FROM and MELIPAYAMAK_BODY_ID. The [provider REST client](https://github.com/Melipayamak/melipayamak-node/blob/master/src/sms/rest.js) documents both SendSMS and BaseServiceNumber. The server accepts Iranian mobile numbers and Persian or Latin digits. Codes expire in 120 seconds, with a 60-second resend delay for pending codes and five verification attempts. Configure SMS spending limits and edge throttles before enabling public delivery.

### Google

Create a [Google OAuth web client](https://developers.google.com/identity/protocols/oauth2/web-server). Add the exact web origin to BAO_ORIGINS. Register that origin plus /auth/google/callback as the redirect URI in Google Cloud, for example `http://127.0.0.1:5173/auth/google/callback` locally. Use HTTPS in production. Serve the SPA at this path, retain the query string during routing and use the registered host when signing in. Enter the ID and secret in the panel. Copy its read-only callback URL to the Google web client. Environment defaults use GOOGLE_CLIENT_ID, GOOGLE_CLIENT_SECRET and GOOGLE_REDIRECT_URI. The web client checks state in the original tab. The server uses a single-use state, PKCE S256 and the code exchange, then fetches the verified subject from Google UserInfo.

On first verification users have ten minutes to choose backup credentials. Future verification signs them into that account. Identities use a unique provider and subject pair, with no email matching. Phone numbers and Google subjects are personal data in the identities table and are deleted with the account. Protect database storage and backups. Pending codes, OAuth states and enrollment tickets live in one API process and expire on restart. Use a shared challenge store before scaling out.

See [contract](../../docs/architecture/api-contract.md) and [validation](../../docs/implementation.md).

### OmniRoute and administration

The standalone /admin page accepts the administrator token without an end-user session. Treat the token as full administrative access. In OmniRoute enter the OpenAI-compatible base URL ending in /v1, and a dedicated API key. Active connections must return a nonempty OpenAI-compatible data array from GET /v1/models. Changing the endpoint requires re-entering the key. Use HTTPS or loopback HTTP. Enable and save. Model discovery is cached for two minutes and retried after ten seconds on failure. The admin panel can force a refresh. Open chats poll once a minute while visible and on window focus. The underlying provider accounts and routing rules remain in OmniRoute. Turning the integration off restores the server environment provider. Usage totals include only total_tokens returned in a streaming usage event. New accounts start with explicit-note memory enabled. Existing account settings are preserved. Admin controls expose note counts and the enabled flag.

### Shop

Set payment instructions to open sales. Clear them to pause sales. Prices are in toman and sample values are editable. Verify each payment and its unique reference against the merchant account before approving. There is no automated bank settlement. Approval unlocks the selected outfit or extends the subscription from its current expiry. Submitted orders retain their quoted price and duration. Account deletion removes order and entitlement records.

Free chat defaults to 60 active minutes per Tehran day. Each accepted model request opens a 60-second interval, overlapping time counts once. An upstream failure after admission still counts. Paid users bypass the time limit. BAO_DAILY_LIMIT is a separate UTC request guard (default 1000). The admin catalog sets the per-response token ceiling.

### Model presentation and availability

The admin panel lists all discovered models, including disabled ones.
GET /api/v1/admin/models returns models, source and settings. POST to the same
admin endpoint with {source,id,settings:{enabled,name,badge}} to save one model.
Preferences follow the source URL and original model ID across synchronizations.
New models are enabled by default. Clear the name or badge to restore the
original ID or remove the badge. Names are limited to 64 characters and badges
to 20. The user endpoints return only enabled IDs and their modelSettings.
Clients refresh on focus or within a minute. Requests always use the original ID.
