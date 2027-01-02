import assert from "node:assert/strict";
import test from "node:test";
import { canonicalOrigin, googleAuthorizeUrl, googleOAuthConfig, googleSignInConfigured, pkcePair } from "./google-oauth";

test("google sign-in is honestly unconfigured without credentials", () => {
  assert.equal(googleSignInConfigured({}), false);
  assert.equal(googleOAuthConfig({ AUTH_GOOGLE_ID: "id" }), null);
  assert.equal(googleSignInConfigured({ AUTH_GOOGLE_ID: "id", AUTH_GOOGLE_SECRET: "s" }), true);
  assert.equal(googleSignInConfigured({ GOOGLE_CLIENT_ID: "id", GOOGLE_CLIENT_SECRET: "s" }), true);
});

test("authorize url carries exact callback, state and PKCE", () => {
  const { verifier, challenge } = pkcePair();
  assert.ok(verifier.length >= 43 && challenge.length >= 43 && verifier !== challenge);
  const url = new URL(googleAuthorizeUrl({
    clientId: "client", state: "state123", codeChallenge: challenge,
    redirectUri: "https://vyapaarsetu-ai.vercel.app/api/auth/google/callback",
  }));
  assert.equal(url.origin + url.pathname, "https://accounts.google.com/o/oauth2/v2/auth");
  assert.equal(url.searchParams.get("redirect_uri"), "https://vyapaarsetu-ai.vercel.app/api/auth/google/callback");
  assert.equal(url.searchParams.get("scope"), "openid email profile");
  assert.equal(url.searchParams.get("code_challenge_method"), "S256");
  assert.equal(url.searchParams.get("state"), "state123");
});

test("canonical origin prefers APP_URL over alias request origin", () => {
  assert.equal(
    canonicalOrigin("https://vyapaarsetu-chi.vercel.app/login", { APP_URL: "https://vyapaarsetu-ai.vercel.app" }),
    "https://vyapaarsetu-ai.vercel.app",
  );
  assert.equal(canonicalOrigin("http://localhost:3000/login", {}), "http://localhost:3000");
});
