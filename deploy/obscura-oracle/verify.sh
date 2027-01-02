#!/usr/bin/env bash
set -euo pipefail

cd "$(dirname "${BASH_SOURCE[0]}")"
quiet="${1:-}"
domain="$(sed -n 's/^DOMAIN=//p' .env | tail -1)"
token="$(sed -n 's/^OBSCURA_CDP_TOKEN=//p' .env | tail -1)"
if [[ -z "$domain" || ${#token} -lt 32 ]]; then
  echo "Missing DOMAIN or a 32+ byte OBSCURA_CDP_TOKEN in .env" >&2
  exit 1
fi

unauth_status="$(curl -sS -o /dev/null -w '%{http_code}' --max-time 15 \
  "https://${domain}/json/version" || true)"
if [[ "$unauth_status" != "401" && "$unauth_status" != "403" ]]; then
  [[ "$quiet" == "--quiet" ]] || echo "FAIL: unauthenticated discovery returned HTTP ${unauth_status}, expected 401/403" >&2
  exit 1
fi

body="$(curl -fsS --max-time 15 \
  -H "Authorization: Bearer ${token}" \
  "https://${domain}/json/version")"
if [[ "$body" != *webSocketDebuggerUrl* && "$body" != *Browser* ]]; then
  [[ "$quiet" == "--quiet" ]] || echo "FAIL: authenticated discovery did not look like CDP: ${body}" >&2
  exit 1
fi

if [[ "$quiet" != "--quiet" ]]; then
  echo "PASS: unauthenticated discovery rejected (HTTP ${unauth_status})."
  echo "PASS: authenticated CDP discovery answered over HTTPS."
  echo "Vercel OBSCURA_CDP_URL=wss://${domain}/devtools/browser"
  echo "Next: set the same token in Vercel, redeploy, then run one approved"
  echo "read-only research job from the VyapaarSetu workspace and check its"
  echo "saved title, final URL, text, links and screenshot evidence."
fi
