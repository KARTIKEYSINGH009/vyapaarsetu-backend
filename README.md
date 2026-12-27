# VyapaarSetu Backend

API-only backend for VyapaarSetu: auth and workspaces, the deterministic
money engine, guard screening, agent negotiation, pooling, approval
gate, and audit log, on Neon Postgres via Drizzle. The website and
portal UI live in the frontend repository (`vyapaarsetu-frontend`),
which calls this service cross-origin.

This is a Next.js app with no product pages — `/` is a plain API notice
and everything real is under `/api/*`, at the exact paths the monolith
used, so the frontend contract is unchanged.

## Setup

```bash
npm install
cp .env.example .env.local   # DATABASE_URL + SESSION_SECRET minimum
npm run dev                  # http://localhost:3001 if frontend is on 3000
npm test
```

Tables and seed data initialise idempotently on first API call
(`src/db/init.ts`); no manual migration step is required. Versioned SQL
also lives in `drizzle/`.

## Environment

| Variable | Required | Meaning |
|---|---|---|
| `DATABASE_URL` | Yes | Neon Postgres pooled connection string |
| `SESSION_SECRET` | Yes | At least 32 random characters (`openssl rand -base64 32`) |
| `APP_URL` | Recommended | Public frontend URL for verification/invite links |
| `CORS_ORIGINS` | No | Extra frontend origins, comma-separated. Defaults: vyapaarsetu-ai.vercel.app + aliases, localhost:3000/:3001 |
| `SESSION_COOKIE_SAMESITE` | No | `lax` (default, same-site) or `none` (cross-site frontend, HTTPS required) |
| `SESSION_COOKIE_DOMAIN` | No | Shared parent domain for subdomain setups, e.g. `.vyapaarsetu.example` |
| `GEMINI_API_KEY` | No | Live LLM negotiation; without it, labelled scripted fallback |
| `OPENAI_API_KEY` | No | Alternative LLM provider |
| `ADMIN_EMAILS`, `IP_HASH_SALT` | No | Platform admins; IP-hash salt |

Secrets live only in the deployment environment, never in this repo.

## Endpoints

| Endpoint | Purpose |
|---|---|
| `GET /api/health` | Database connectivity |
| `POST /api/auth/register` · `login` · `logout` · `logout-all` | Sessions (HttpOnly cookie) |
| `GET /api/auth/me` | Current user, workspace, role permissions |
| `POST /api/auth/verify-email` · `forgot-password` · `reset-password` | Account verification/recovery |
| `POST /api/workspaces/switch` | Switch active workspace |
| `GET/POST/PATCH/DELETE /api/workspaces/members` | Members and invites |
| `POST /api/workspaces/invites/accept` | Accept invite (verified email required) |
| `POST /api/intent` | Submit a procurement requirement |
| `GET /api/quotes` | Supplier quotes with landed-cost breakdown |
| `GET/POST /api/negotiate` | Agent negotiation transcript / run |
| `POST /api/pool/join` | Join the pooled order |
| `GET /api/approval` | Approval summary with maths trace |
| `POST /api/approve` · `POST /api/reject` | Founder decision gate |
| `GET /api/audit` | Audit activity |

Money rules: integer paise everywhere; landed = base + freight + GST;
saving = (ceiling − best) × quantity. Canonical example: ₹15.00
ceiling, ₹13.90 pooled, 1,000 jars, **₹1,100** saved. Supplier network
is simulated and labelled as such in every response until real
factories are onboarded. No order exists before explicit approval.

## CORS and CSRF

Middleware answers preflight and echoes `Access-Control-Allow-Origin`
only for allowlisted origins, always with credentials. The CSRF
same-origin check (`assertSameOrigin`) accepts those same allowlisted
frontend origins; anything else is blocked.

## Auth cookies across origins (read before deploying)

1. **Recommended — same site, subdomains.** Frontend on `www.<domain>`,
   backend on `api.<domain>`, `SESSION_COOKIE_DOMAIN=.<domain>`,
   `SESSION_COOKIE_SAMESITE=lax`. Identical cookie behaviour to the
   monolith.
2. **Different sites** (two `*.vercel.app` projects are cross-site —
   `vercel.app` is a public suffix): set
   `SESSION_COOKIE_SAMESITE=none`, HTTPS everywhere, frontend origin in
   `CORS_ORIGINS`. Works today; browsers increasingly restrict
   cross-site cookies, so treat as interim until a custom domain.

A bearer-token API was considered and rejected for now: it would move
session handling into frontend JavaScript (XSS exposure) for no benefit
once subdomains exist.

## Deploy

Deploy as a standard Next.js app (Vercel project 2 of 2). Set the env
vars above for Production/Preview/Development, point the frontend's
`NEXT_PUBLIC_API_URL` at this deployment, and confirm the frontend
origin is in `CORS_ORIGINS`. Known limit: no transactional email
provider yet, so verification/reset emails are not sent and responses
say so honestly (`sent: false`).
