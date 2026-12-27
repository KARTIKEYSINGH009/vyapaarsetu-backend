# VyapaarSetu

Kartikey's VyapaarSetu website and personal agent portal, live at
https://vyapaarsetu-ai.vercel.app

Single Next.js app: Kartikey's zip UI in `src/app/(frontend)` plus the
backend API in `src/app/api`, deterministic paise money engine, guard,
negotiation, pooling, approval gate, audit and Neon Postgres in
`src/lib` and `src/db`. English only. Suppliers are simulated and
labelled until real factories are onboarded; nothing commits without
founder approval.

The zip's Payload backend ran on Figma Cloud and cannot run on Vercel;
its collections are mapped to this backend. See
`docs/BACKEND-MAPPING.md`. One auth system only: backend HttpOnly
session cookie.

Binary assets (mascot webp images and the film) live in the
`vyapaarsetu-frontend` repository `public/` folder; the film loads from
that repo's raw URL. Mascots are also deployed same-origin.

## Setup

```bash
npm install
cp .env.example .env.local
npm run dev
npm run typecheck
npm run build
```

Routes: `/` website, `/dashboard` and `/app` portal, `/preview` and
`/app/preview` sample dashboard, `/login`, `/signup`, `/api/*` backend.
