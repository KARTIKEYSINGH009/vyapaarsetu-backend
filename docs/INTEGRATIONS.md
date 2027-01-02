# VyapaarSetu integrations

## Status today (honest, 2 Jan 2027)

Nothing in this table is live-connected in production yet except the
WhatsApp owner-send draft flow. Code paths exist and are tested; each
row stays **not configured** in `/api/health` until its key or host is
added in Vercel and the flow is smoke-tested end to end.

| Integration | Health field | Needs | Status |
|---|---|---|---|
| Obscura agent browser | `browserConfigured` | Docker/VPS host behind TLS, `OBSCURA_CDP_URL` (`wss://…`), `OBSCURA_CDP_TOKEN` | Not configured — no host yet |
| Whisper voice fallback | `whisperConfigured` | `OPENAI_API_KEY`, or self-hosted `WHISPER_API_URL` (+ `WHISPER_API_KEY` if it requires one) | Not configured — TinyASR/browser voice is first |
| Email send (Brevo) | `emailSendConfigured` | `BREVO_API_KEY` + verified-sender `MAIL_FROM` | Not configured — verification/reset/invite mail does not send until then |
| Gmail read/send | `gmailReadConfigured` | Per-workspace Gmail OAuth (not built) | Disabled by design; a deployment-wide Gmail token is ignored |
| LLM (Gemini/OpenAI) | `llmConfigured` | `GEMINI_API_KEY` or `OPENAI_API_KEY` (optional `GEMINI_MODEL`/`OPENAI_MODEL`) | Not configured — deterministic/scripted fallback, labelled |
| WhatsApp drafts | `whatsappOwnerSendReady` | Nothing | Ready — draft plus `wa.me` link, owner taps send |

Environment names and comments live in `.env.example`. Secrets belong
only in Vercel/local env, never in Git, docs or screenshots.

## Obscura agent browser

Obscura is the Apache-2.0 open-source headless browser from
`h4ckf0r0day/obscura`. It exposes Chrome DevTools Protocol and must be hosted
outside Vercel functions, for example on a small VPS or container host:

```bash
export OBSCURA_CDP_TOKEN='<long-random-token>'
docker run -d --name obscura -p 127.0.0.1:9222:9222 \
  -e OBSCURA_CDP_TOKEN h4ckf0r0day/obscura
```

Put a TLS reverse proxy in front of the CDP endpoint, keep the token secret,
then set in Vercel:

```text
OBSCURA_CDP_URL=wss://browser.your-domain.example/devtools/browser
OBSCURA_CDP_TOKEN=<same-token>
```

VyapaarSetu only runs read-only research after owner approval, blocks private
and credential URLs, and saves title, final URL, extracted text, links and
screenshot evidence in `integration_browser_jobs`. It does not log in, submit
forms, send messages or spend money.

## Voice: TinyASR first, Whisper fallback

On-device TinyASR/browser dictation is used first. Whisper is only a fallback
for a recording the owner approves sending.

Hosted Whisper:

```text
OPENAI_API_KEY=<key>
WHISPER_MODEL=whisper-1
```

Self-hosted OpenAI-compatible Whisper endpoint:

```text
WHISPER_API_URL=https://whisper.your-domain.example/v1/audio/transcriptions
WHISPER_API_KEY=<optional-token>
WHISPER_MODEL=<model-name>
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
reading and Gmail sending are disabled until each workspace connects its own
OAuth account. A deployment-wide Gmail refresh token must not be used,
because every tenant would otherwise read or send as the same mailbox.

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

## LLM (Gemini or OpenAI)

Extraction, negotiation and live chat use `GEMINI_API_KEY` first, else
`OPENAI_API_KEY` (`GEMINI_MODEL`/`OPENAI_MODEL` override the default
models). With no key, the deterministic money engine and scripted
fallbacks run and stay labelled as such; nothing claims to be a live
LLM specialist. Adding a key is not enough on its own: evaluate the
live answers before presenting them as connected.
