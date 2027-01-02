# VyapaarSetu repositories — one canonical app, no mirror commits

Decided 2 Jan 2027. Mirroring every commit into two repositories is
stopped. It doubled push work, invited drift, and made it unclear
which copy judges should read.

## The rule

| Repository | Role |
|---|---|
| `KARTIKEYSINGH009/vyapaarsetu-backend` | **Canonical full app.** Frontend, backend, auth, bridge matching, integrations, tests and docs in one Next.js app. **This is the GHCI 27 submission repo link.** All changes land here first. |
| `KARTIKEYSINGH009/vyapaarsetu-frontend` | **UI companion / archive.** Kartikey's exact UI and assets as a reference snapshot. Synced only at milestones (for example a submission freeze or a major UI change), never commit-by-commit. |

- New work, fixes and pull requests go to **vyapaarsetu-backend**.
- Do not open the same change in both repositories.
- Do not delete either repository or its branches; the frontend repo
  stays as history and a UI reference.
- When a milestone sync happens, note the backend commit it was taken
  from in the frontend repo's commit message or README.
- The live site (https://vyapaarsetu-ai.vercel.app) deploys from the
  canonical app, not from the frontend companion.

## Paste-ready GitHub descriptions

Repository descriptions cannot be changed through the connector used
for code pushes, so Kartikey or Dhyey pastes these once in each
repo's **About → Edit repository details** on GitHub.

**vyapaarsetu-backend** (canonical, submission repo):

```text
VyapaarSetu — the Business Bridge. Canonical full app: a personal AI agent team for any business, connecting supply with demand with owner approval. GHCI 27, TEAM SON. Live: vyapaarsetu-ai.vercel.app
```

Website field: `https://vyapaarsetu-ai.vercel.app`

**vyapaarsetu-frontend** (UI companion/archive):

```text
VyapaarSetu UI companion/archive — exact frontend and assets snapshot, synced at milestones only. Canonical full app and submission repo: vyapaarsetu-backend. Live: vyapaarsetu-ai.vercel.app
```

Website field: `https://vyapaarsetu-ai.vercel.app`
