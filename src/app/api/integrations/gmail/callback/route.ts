import crypto from "node:crypto";
import { sql } from "drizzle-orm";
import { NextResponse } from "next/server";
import { getDb } from "@/db";
import { ensureInitialised } from "@/db/init";
import { sessionFromCookies } from "@/lib/app-auth";
import { extractCookieValue } from "@/lib/auth";
import { canonicalOrigin } from "@/lib/google-oauth";
import { encryptToken, exchangeGmailCode, GMAIL_CALLBACK_PATH, GMAIL_STATE_COOKIE, GMAIL_VERIFIER_COOKIE } from "@/lib/gmail";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

export async function GET(request: Request) {
  const origin = canonicalOrigin(request.url);
  const done = (reason: string) => {
    const response = NextResponse.redirect(new URL(`/dashboard?gmail=${reason}`, origin));
    response.cookies.set(GMAIL_STATE_COOKIE, "", { path: "/api/integrations/gmail", maxAge: 0 });
    response.cookies.set(GMAIL_VERIFIER_COOKIE, "", { path: "/api/integrations/gmail", maxAge: 0 });
    return response;
  };
  const params = new URL(request.url).searchParams;
  if (params.get("error")) return done("cancelled");
  const code = params.get("code"), state = params.get("state");
  const expected = extractCookieValue(request, GMAIL_STATE_COOKIE);
  const verifier = extractCookieValue(request, GMAIL_VERIFIER_COOKIE);
  if (!code || !state || !expected || !verifier || state.length !== expected.length ||
      !crypto.timingSafeEqual(Buffer.from(state), Buffer.from(expected))) return done("expired");
  const ctx = await sessionFromCookies();
  if (!ctx) return NextResponse.redirect(new URL("/login?gmail=sign-in-first", origin));
  try {
    const tokens = await exchangeGmailCode({ code, codeVerifier: verifier, redirectUri: `${origin}${GMAIL_CALLBACK_PATH}` });
    if (!tokens.refreshToken) return done("no-refresh-token");
    await ensureInitialised();
    const ws = ctx.activeWorkspace.id, uid = ctx.user.id;
    await getDb().execute(sql`
      insert into integration_gmail_connections (workspace_id, user_id, email, refresh_token_enc, access_token_enc, access_expires_at, scopes)
      values (${ws}, ${uid}, ${tokens.email}, ${encryptToken(tokens.refreshToken)}, ${encryptToken(tokens.accessToken)}, ${tokens.expiresAt.toISOString()}, ${tokens.scope})
      on conflict (workspace_id) do update set user_id=excluded.user_id, email=excluded.email,
        refresh_token_enc=excluded.refresh_token_enc, access_token_enc=excluded.access_token_enc,
        access_expires_at=excluded.access_expires_at, scopes=excluded.scopes, updated_at=now()`);
    return done("connected");
  } catch {
    return done("failed");
  }
}
