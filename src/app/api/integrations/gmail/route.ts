import crypto from "node:crypto";
import { NextResponse } from "next/server";
import { sessionFromCookies } from "@/lib/app-auth";
import { canonicalOrigin, googleOAuthConfig } from "@/lib/google-oauth";
import { gmailAuthorizeUrl, pkcePair, GMAIL_CALLBACK_PATH, GMAIL_STATE_COOKIE, GMAIL_VERIFIER_COOKIE } from "@/lib/gmail";
import { enforceRateLimit } from "@/lib/rate-limit";
import { getClientIpHash } from "@/lib/request-security";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

// Start per-workspace Gmail OAuth. Signed-in only; the connection is bound
// to the active workspace in the callback, never shared across workspaces.
export async function GET(request: Request) {
  const origin = canonicalOrigin(request.url);
  const config = googleOAuthConfig();
  if (!config) return NextResponse.redirect(new URL("/dashboard?gmail=not-configured", origin));
  if (new URL(request.url).origin !== origin)
    return NextResponse.redirect(new URL("/api/integrations/gmail", origin));
  const ctx = await sessionFromCookies();
  if (!ctx) return NextResponse.redirect(new URL("/login?gmail=sign-in-first", origin));
  await enforceRateLimit({ bucketKey: `gmail:connect:ip:${getClientIpHash(request)}`, limit: 20, windowSeconds: 3600 }).catch(() => null);
  const state = crypto.randomBytes(24).toString("base64url");
  const { verifier, challenge } = pkcePair();
  const response = NextResponse.redirect(gmailAuthorizeUrl({
    clientId: config.clientId,
    redirectUri: `${origin}${GMAIL_CALLBACK_PATH}`,
    state, codeChallenge: challenge,
  }));
  const cookie = { httpOnly: true, sameSite: "lax" as const, secure: origin.startsWith("https:"), path: "/api/integrations/gmail", maxAge: 600 };
  response.cookies.set(GMAIL_STATE_COOKIE, state, cookie);
  response.cookies.set(GMAIL_VERIFIER_COOKIE, verifier, cookie);
  return response;
}
