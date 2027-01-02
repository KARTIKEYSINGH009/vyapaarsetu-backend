import crypto from "node:crypto";
import { NextResponse } from "next/server";
import {
  canonicalOrigin, googleAuthorizeUrl, googleOAuthConfig, pkcePair,
  GOOGLE_CALLBACK_PATH, GOOGLE_STATE_COOKIE, GOOGLE_VERIFIER_COOKIE,
} from "@/lib/google-oauth";
import { enforceRateLimit } from "@/lib/rate-limit";
import { getClientIpHash } from "@/lib/request-security";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

export async function GET(request: Request) {
  const config = googleOAuthConfig();
  const origin = canonicalOrigin(request.url);
  if (!config) {
    return NextResponse.redirect(new URL("/login?google=not-configured", origin));
  }
  // State/PKCE cookies must live on the canonical domain the callback
  // returns to, so alias domains bounce to canonical first.
  if (new URL(request.url).origin !== origin) {
    return NextResponse.redirect(new URL("/api/auth/google", origin));
  }
  await enforceRateLimit({
    bucketKey: `auth:google:ip:${getClientIpHash(request)}`,
    limit: 20, windowSeconds: 3600,
  }).catch(() => null);
  const state = crypto.randomBytes(24).toString("base64url");
  const { verifier, challenge } = pkcePair();
  const response = NextResponse.redirect(googleAuthorizeUrl({
    clientId: config.clientId,
    redirectUri: `${origin}${GOOGLE_CALLBACK_PATH}`,
    state, codeChallenge: challenge,
  }));
  const cookie = { httpOnly: true, sameSite: "lax" as const, secure: origin.startsWith("https:"), path: "/api/auth/google", maxAge: 600 };
  response.cookies.set(GOOGLE_STATE_COOKIE, state, cookie);
  response.cookies.set(GOOGLE_VERIFIER_COOKIE, verifier, cookie);
  return response;
}
