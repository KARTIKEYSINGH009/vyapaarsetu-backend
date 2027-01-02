# VyapaarSetu integrations

## Status today (honest, 2 Jan 2027)

Nothing in this table is live-connected in production yet except the
WhatsApp owner-send draft flow. Code paths exist and are tested; each
row stays **not configured** in `/api/health` until its key or host is
added in Vercel and the flow is smoke-tested end to end.

| Integration | Health field | Needs | Status |
|---|---|---|---|
| Agent browser | `browserConfigured` | Hyperbrowser free credits (`HYPERBROWSER_API_KEY`) primary; Obscura on Render Free backup; Browserless last | Obscura configured in production; Hyperbrowser key pending signup |
| Groq Whisper voice fallback | `whisperConfigured` | `GROQ_API_KEY` (free tier; optional `GROQ_WHISPER_MODEL`), else `OPENAI_API_KEY` or self-hosted `WHISPER_API_URL` | Not configured until key added — TinyASR/browser voice is first, no TTS |
| Email send (Brevo) | `brevoConfigured` | `BREVO_API_KEY` + verified-sender `MAIL_FROM` | Code ready; needs Brevo account + verified sender added in Vercel |
| Gmail read/send | `gmailOAuthConfigured` | Google OAuth client + Gmail API enabled + per-workspace connect | Built: Services Email connect Gmail; tokens encrypted per workspace |
| LLM (Groq free primary) | `llmConfigured`/`llmProvider` | `GROQ_API_KEY` (already used for Whisper; optional `GROQ_LLM_MODEL`), else Gemini/OpenAI | Groq llama-3.3-70b-versatile chat/extraction/negotiation when key present |
| Google sign-in | `/workspace` `google` flag | Google Cloud Web OAuth client: `AUTH_GOOGLE_ID` + `AUTH_GOOGLE_SECRET` in Vercel, redirect URI `https://vyapaarsetu-ai.vercel.app/api/auth/google/callback` | Not configured — button honestly disabled, email sign-in works |
| WhatsApp drafts | `whatsappOwnerSendReady` | Nothing | Ready — draft plus `wa.me` link, owner taps send |

Environment names and comments live in `.env.example`. Secrets belong
only in Vercel/local env, never in Git, docs or screenshots.

## Agent browser: Hyperbrowser primary, Obscura backup, Browserless last

**Hyperbrowser** is primary when `HYPERBROWSER_API_KEY` is set: real
cloud Chrome, fast session start, no cold wake. Free plan gives 5,000
credits once (about 50 browser hours at 100 credits/hour, 1 concurrent
session, 7-day retention); renewal is unclear, so credits are finite.
Each approved job creates one plain session
(`POST https://api.hyperbrowser.ai/api/session`, `x-api-key` header,
`timeoutMinutes: 5`, no stealth, no proxy, no CAPTCHA solving),
connects to its `wsEndpoint` over CDP, saves the same evidence, and
always stops the session in `finally`
(`PUT /api/session/{id}/stop`) so idle sessions do not burn credits.
If Hyperbrowser fails, research falls through to Obscura, then
Browserless, because it is read-only. Set
`AGENT_BROWSER_PROVIDER=obscura` to run Obscura first and preserve
credits. Signup is Kartikey personally at hyperbrowser.ai; stop at
any card/payment request, copy the API key from the dashboard, set
only `HYPERBROWSER_API_KEY` in Vercel production, then redeploy.

Compared with Render Obscura: Hyperbrowser is faster and a real
Chrome, but credits end; Obscura on Render Free is perpetual and
open source, but 512 MB, weak CPU and about a minute to wake after
15 idle minutes. Keeping both gives speed now and a free backup.

Fallback free service: **Browserless** (used only when Obscura is not configured). Free plan needs no credit card,
gives 1,000 units/month (1 unit = up to 30 seconds), 2 concurrent
browsers and 2-minute sessions, and connects directly over CDP
WebSocket with an `Authorization: Bearer` header. That fits one
approved read-only research job and its screenshot evidence. Plain
route only: no stealth, proxy or CAPTCHA solving is requested.

Compared 2 Jan 2027: Browserbase free is 1 browser hour/month and
signup asks phone; Steel Launch gives $30 one-time credits for
90 days; Browserless renews monthly and needs no session API, but its
free signups were paused when checked, so it stays last fallback.

Signup (Kartikey personally, stop at any card/payment request):
create the free Browserless account, copy the API token from the
dashboard, set only this in Vercel production, then redeploy:

```text
BROWSERLESS_TOKEN=<token>
```

Optional region override: `BROWSERLESS_CDP_URL=wss://production-sfo.browserless.io`.

### Obscura on Render Free (easiest no-card self-host)

Obscura is the Apache-2.0 open-source headless browser from
`h4ckf0r0day/obscura`. It exposes Chrome DevTools Protocol and must be hosted
outside Vercel functions. Kartikey has no credit card, so Oracle Cloud is
blocked at card verification. The easiest durable no-card host is Render
Free: stable `onrender.com` TLS URL, Docker deploy from GitHub, WebSocket
support, no card. Bundle and exact click path:
`deploy/obscura-render/` (`Dockerfile`, optional `render.yaml`, `README.md`).

Render Free spins down after 15 idle minutes and wakes in about a minute,
so `runBrowserResearch` first sends an authenticated HTTPS request to
Obscura `/json/version` (75-second budget) and only then opens the CDP
WebSocket. Obscura authenticates with an `Authorization: Bearer <token>`
header (minimum 32 bytes); VyapaarSetu sends that header for both wake-up
and CDP, and never puts the token in the URL.

After the Render service is Live and authenticated `/json/version`
returns version JSON while unauthenticated returns 401/403, set in Vercel:

```text
OBSCURA_CDP_URL=wss://vyapaarsetu-obscura.onrender.com/devtools/browser
OBSCURA_CDP_TOKEN=<same-token>
```

Replace the host with the actual Render host. Obscura is the
perpetual backup behind Hyperbrowser and ahead of Browserless.
The older Oracle bundle remains in `deploy/obscura-oracle/` only for a
future card-verified VPS; it is not the current path. Hugging Face Docker
Spaces now require a paid plan to create, Fly no-card credit lasts 7 days
with 5-minute Machine stops, Cloudflare Quick Tunnel hostnames change on
every restart, and Codespaces is an idle-stopping dev environment, so none
beats Render Free for this endpoint.

VyapaarSetu only runs read-only research after owner approval, blocks private
and credential URLs, and saves title, final URL, extracted text, links and
screenshot evidence in `integration_browser_jobs`. It does not log in, submit
forms, send messages or spend money.

## Voice: TinyASR first, Groq Whisper fallback, no TTS

On-device TinyASR/browser dictation is used first and agents reply in
text only: there is no text-to-speech anywhere. Groq Whisper is only a
fallback for a recording the owner approves sending. Groq (not xAI
Grok) exposes an OpenAI-compatible transcription endpoint,
`POST https://api.groq.com/openai/v1/audio/transcriptions`, with a
free tier and no card. Default model `whisper-large-v3-turbo`
(multilingual, fast); `whisper-large-v3` is the accuracy option.
Free-tier files cap at 25 MB, matching the existing upload guard.

Signup (Kartikey personally, stop at any card/payment request):
create the free account at console.groq.com, create an API key at
console.groq.com/keys, set only this in Vercel production, redeploy:

```text
GROQ_API_KEY=<key>
GROQ_WHISPER_MODEL=whisper-large-v3-turbo
```

Provider order in code: Groq, then self-hosted `WHISPER_API_URL`,
then OpenAI. Alternatives:

```text
OPENAI_API_KEY=<key>
WHISPER_MODEL=whisper-1
WHISPER_API_URL=https://whisper.your-domain.example/v1/audio/transcriptions
WHISPER_API_KEY=<optional-token>
```

## Email draft, send and read

Drafts are saved in `integration_email_drafts` and cannot send until the owner
approves that exact draft.

Sending with Brevo:

```text
BREVO_API_KEY=<key>
MAIL_FROM=hello@your-verified-domain.example
MAIL_FROM_NAME=VyapaarSetu
```

Brevo transactional email sends; it does not read a normal inbox. Gmail
read/send is per-workspace OAuth: signed-in owner opens Services, Email,
connect Gmail (`/api/integrations/gmail`), Google consent with
`gmail.readonly` + `gmail.send`, callback stores encrypted refresh token
bound to that workspace only. Approved drafts send from connected Gmail
first, Brevo backup/transactional. Inbox sync stores messages scoped to
workspace. Deployment-wide Gmail token never used. Google Cloud: enable
Gmail API, add redirect URI
`https://vyapaarsetu-ai.vercel.app/api/integrations/gmail/callback` to same
Web OAuth client, publish consent or add test users (Gmail scopes are
sensitive; unverified app warning/test-user limit until verified).
Brevo: free account, verify sender/domain, create API key, set
`BREVO_API_KEY` + `MAIL_FROM` in Vercel production, redeploy, verify one
approved draft and one password-reset mail.

Secrets belong only in deployment environment variables, never in Git.

## WhatsApp without a Business number

No fake WhatsApp API sending is used. Pico saves a draft in
`integration_message_drafts` and returns:

- `https://wa.me/<number>?text=<draft>` for the owner to tap and send from
  their own WhatsApp number;
- a Telegram share link;
- a mailto fallback;
- copyable draft text.

A WhatsApp Business Platform number is only needed later for automated API
sending, templates and inbound webhooks.

## LLM (Groq free primary, Gemini/OpenAI backup)

Extraction, negotiation and live workspace chat use Groq free tier first
(`GROQ_API_KEY`, same key as Whisper, model `GROQ_LLM_MODEL` default
`llama-3.3-70b-versatile`, OpenAI-compatible
`https://api.groq.com/openai/v1/chat/completions`), else Gemini, else
OpenAI. With no key, deterministic fallbacks run labelled. LLM never
sends, buys or commits: drafts/approvals owner-gated, money maths
deterministic. Free-tier 429s surface as retry guidance.
