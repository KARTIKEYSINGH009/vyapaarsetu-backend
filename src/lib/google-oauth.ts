import crypto from "node:crypto";

// Google sign-in wired into the existing VyapaarSetu session system
// (vs_session cookie), not a parallel NextAuth session. It stays
// honestly disabled until a Google Cloud OAuth client is configured:
// AUTH_GOOGLE_ID/AUTH_GOOGLE_SECRET (or GOOGLE_CLIENT_ID/SECRET).

export interface GoogleOAuthConfig {
  clientId: string;
  clientSecret: string;
}

export function googleOAuthConfig(
  env: Record<string, string | undefined> = process.env,
): GoogleOAuthConfig | null {
  const clientId = (env.AUTH_GOOGLE_ID || env.GOOGLE_CLIENT_ID || "").trim();
  const clientSecret = (env.AUTH_GOOGLE_SECRET || env.GOOGLE_CLIENT_SECRET || "").trim();
  if (!clientId || !clientSecret) return null;
  return { clientId, clientSecret };
}

export function googleSignInConfigured(
  env: Record<string, string | undefined> = process.env,
): boolean {
  return googleOAuthConfig(env) !== null;
}

/** Canonical origin for the OAuth redirect; aliases bounce here first. */
export function canonicalOrigin(requestUrl: string, env: Record<string, string | undefined> = process.env): string {
  const appUrl = (env.APP_URL || env.NEXT_PUBLIC_SITE_URL || "").trim();
  if (appUrl) {
    try { return new URL(appUrl).origin; } catch { /* fall through */ }
  }
  return new URL(requestUrl).origin;
}

export const GOOGLE_CALLBACK_PATH = "/api/auth/google/callback";
export const GOOGLE_STATE_COOKIE = "vs_google_state";
export const GOOGLE_VERIFIER_COOKIE = "vs_google_verifier";

export function pkcePair(): { verifier: string; challenge: string } {
  const verifier = crypto.randomBytes(32).toString("base64url");
  const challenge = crypto.createHash("sha256").update(verifier).digest("base64url");
  return { verifier, challenge };
}

export function googleAuthorizeUrl(params: {
  clientId: string;
  redirectUri: string;
  state: string;
  codeChallenge: string;
}): string {
  const url = new URL("https://accounts.google.com/o/oauth2/v2/auth");
  url.searchParams.set("client_id", params.clientId);
  url.searchParams.set("redirect_uri", params.redirectUri);
  url.searchParams.set("response_type", "code");
  url.searchParams.set("scope", "openid email profile");
  url.searchParams.set("state", params.state);
  url.searchParams.set("code_challenge", params.codeChallenge);
  url.searchParams.set("code_challenge_method", "S256");
  url.searchParams.set("prompt", "select_account");
  return url.toString();
}

export interface GoogleProfile {
  sub: string;
  email: string;
  emailVerified: boolean;
  name: string;
}

export async function exchangeGoogleCode(params: {
  config: GoogleOAuthConfig;
  code: string;
  codeVerifier: string;
  redirectUri: string;
  fetchFn?: typeof fetch;
}): Promise<GoogleProfile> {
  const fetchFn = params.fetchFn ?? fetch;
  const tokenRes = await fetchFn("https://oauth2.googleapis.com/token", {
    method: "POST",
    headers: { "content-type": "application/x-www-form-urlencoded" },
    body: new URLSearchParams({
      client_id: params.config.clientId,
      client_secret: params.config.clientSecret,
      code: params.code,
      code_verifier: params.codeVerifier,
      grant_type: "authorization_code",
      redirect_uri: params.redirectUri,
    }),
  });
  if (!tokenRes.ok) throw new Error("google_token_exchange_failed");
  const token = (await tokenRes.json()) as { access_token?: string };
  if (!token.access_token) throw new Error("google_token_exchange_failed");
  const profileRes = await fetchFn("https://openidconnect.googleapis.com/v1/userinfo", {
    headers: { authorization: `Bearer ${token.access_token}` },
  });
  if (!profileRes.ok) throw new Error("google_profile_failed");
  const profile = (await profileRes.json()) as {
    sub?: string; email?: string; email_verified?: boolean; name?: string;
  };
  if (!profile.sub || !profile.email) throw new Error("google_profile_failed");
  return {
    sub: profile.sub,
    email: profile.email.trim().toLowerCase(),
    emailVerified: profile.email_verified === true,
    name: (profile.name || profile.email.split("@")[0]).trim().slice(0, 80),
  };
}
