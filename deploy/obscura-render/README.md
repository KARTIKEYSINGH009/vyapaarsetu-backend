# Obscura on Render Free (easiest no-credit-card setup)

This is the easiest durable no-card host found for VyapaarSetu's own
Obscura browser. Render Free needs no credit card, gives a stable
`https://<service>.onrender.com` URL with managed TLS, and supports
WebSockets. The trade-off is real: the free service spins down after
15 minutes without inbound traffic and takes about one minute to wake.
VyapaarSetu therefore sends an authenticated HTTPS wake-up request to
Obscura's `/json/version` endpoint before opening the CDP WebSocket.

Free limits to respect: 512 MB RAM, about 0.1 CPU, 750 free instance
hours per workspace per month, 5 GB outbound bandwidth on the Hobby
workspace, ephemeral filesystem, and Render may restart/suspend a free
service. Do not use a keep-alive pinger to defeat spin-down; one
always-awake service can consume nearly all 750 hours and bandwidth
overage without a payment method suspends free services.

## One-time setup (Kartikey, in his own Render account)

1. Generate one token locally and keep it out of chat/Git:
   `openssl rand -hex 32`
2. Sign up at Render with GitHub. Stop if it asks for a card; Free web
   service creation should not.
3. New > Web Service > connect `KARTIKEYSINGH009/vyapaarsetu-backend`.
4. Settings:
   - Name: `vyapaarsetu-obscura`
   - Region: Singapore (closest to India among Render regions)
   - Branch: `main`
   - Root Directory: `deploy/obscura-render`
   - Runtime: Docker
   - Instance type: Free
   - Dockerfile path: `./Dockerfile`
   - Auto-deploy: off is safer; redeploy manually after reviewing changes.
5. Environment variable:
   - `OBSCURA_CDP_TOKEN=<the generated token>`
   Do not set `PORT`; Render injects it and the Dockerfile reads it.
6. Create/deploy and wait for Live. Note the service URL, for example
   `https://vyapaarsetu-obscura.onrender.com`.
7. Verify auth without printing the token:
   - Unauthenticated `GET /json/version` must return 401/403.
   - Authenticated `GET /json/version` with
     `Authorization: Bearer <token>` must return Obscura/CDP version JSON.
8. In Vercel production for the existing `vyapaarsetu` project set:
   - `OBSCURA_CDP_URL=wss://vyapaarsetu-obscura.onrender.com/devtools/browser`
     (replace the host with the actual Render host)
   - `OBSCURA_CDP_TOKEN=<same token>`
   Obscura is primary in code: when its URL and token are set it wins
   even if `BROWSERLESS_TOKEN` is also present.
9. Redeploy VyapaarSetu, check `/api/health` reports the browser
   configured, then run one owner-approved read-only research job and
   confirm final URL, title, text/links and screenshot evidence are saved.

## Security rules

- Token only in Render + Vercel secret environment variables and the
  `Authorization: Bearer` header. Never in the URL, Git, screenshots or chat.
- Obscura binds `0.0.0.0` inside Render because Render's edge proxy must
  reach it; the required Bearer token is the access control. Rotate the
  token immediately if it is exposed.
- Research stays owner-approved and read-only: no login, form submission,
  message sending or spending through this browser.

## Why not the other no-card options?

- Hugging Face Docker Spaces: CPU Basic hardware is $0/hour, but creating
  a Docker Space now requires a paid PRO/Team/Enterprise plan.
- Fly.io: no-card credit is one-time $1 for 7 days and Machines stop
  after 5 minutes; monthly free usage needs a card.
- Local laptop + Cloudflare Quick Tunnel: no account/card and WebSockets
  work, but the hostname changes every restart, there is no uptime
  guarantee, and agents stop when the laptop sleeps/offline. Good demo
  fallback, not the product endpoint.
- GitHub Codespaces: personal free quota is about 60 real hours/month on
  a 2-core machine, idle-stops, max session limits apply, and public port
  forwarding is a development feature, not a production browser host.
