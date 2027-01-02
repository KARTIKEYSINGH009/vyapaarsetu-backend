import crypto from "node:crypto";
import { googleOAuthConfig, pkcePair } from "./google-oauth";
import { draftEmail } from "./integrations";

// Per-workspace Gmail OAuth. Tokens are encrypted at rest (AES-256-GCM,
// key derived from GMAIL_TOKEN_ENCRYPTION_KEY or SESSION_SECRET) and are
// only ever used for the workspace that connected them. A deployment-wide
// Gmail token is never accepted.
export const GMAIL_CALLBACK_PATH = "/api/integrations/gmail/callback";
export const GMAIL_SCOPES = "openid email https://www.googleapis.com/auth/gmail.readonly https://www.googleapis.com/auth/gmail.send";
export const GMAIL_STATE_COOKIE = "vs_gmail_state";
export const GMAIL_VERIFIER_COOKIE = "vs_gmail_verifier";

export function gmailOAuthConfigured(env: Record<string,string|undefined> = process.env) {
  return googleOAuthConfig(env) !== null;
}
export function gmailAuthorizeUrl(params: { clientId: string; redirectUri: string; state: string; codeChallenge: string }) {
  const url = new URL("https://accounts.google.com/o/oauth2/v2/auth");
  url.searchParams.set("client_id", params.clientId);
  url.searchParams.set("redirect_uri", params.redirectUri);
  url.searchParams.set("response_type", "code");
  url.searchParams.set("scope", GMAIL_SCOPES);
  url.searchParams.set("state", params.state);
  url.searchParams.set("code_challenge", params.codeChallenge);
  url.searchParams.set("code_challenge_method", "S256");
  url.searchParams.set("access_type", "offline");
  url.searchParams.set("prompt", "consent select_account");
  return url.toString();
}
export { pkcePair };

function key(env: Record<string,string|undefined>) {
  const secret = env.GMAIL_TOKEN_ENCRYPTION_KEY || env.SESSION_SECRET || "";
  if (secret.length < 32) throw new Error("Gmail token encryption is not configured.");
  return crypto.createHash("sha256").update(`vyapaarsetu-gmail:${secret}`).digest();
}
export function encryptToken(plain: string, env: Record<string,string|undefined> = process.env): string {
  const iv = crypto.randomBytes(12);
  const cipher = crypto.createCipheriv("aes-256-gcm", key(env), iv);
  const enc = Buffer.concat([cipher.update(plain, "utf8"), cipher.final()]);
  return [iv, cipher.getAuthTag(), enc].map((b) => b.toString("base64url")).join(".");
}
export function decryptToken(stored: string, env: Record<string,string|undefined> = process.env): string {
  const [iv, tag, enc] = stored.split(".").map((p) => Buffer.from(p, "base64url"));
  if (!iv || !tag || !enc) throw new Error("Stored Gmail token is invalid.");
  const decipher = crypto.createDecipheriv("aes-256-gcm", key(env), iv);
  decipher.setAuthTag(tag);
  return Buffer.concat([decipher.update(enc), decipher.final()]).toString("utf8");
}

export interface GmailTokens { accessToken: string; refreshToken: string | null; expiresAt: Date; email: string; scope: string }

export async function exchangeGmailCode(params: { code: string; codeVerifier: string; redirectUri: string; env?: Record<string,string|undefined>; fetchFn?: typeof fetch }): Promise<GmailTokens> {
  const config = googleOAuthConfig(params.env);
  if (!config) throw new Error("gmail_not_configured");
  const fetchFn = params.fetchFn ?? fetch;
  const res = await fetchFn("https://oauth2.googleapis.com/token", {
    method: "POST", headers: { "content-type": "application/x-www-form-urlencoded" },
    body: new URLSearchParams({ client_id: config.clientId, client_secret: config.clientSecret, code: params.code, code_verifier: params.codeVerifier, grant_type: "authorization_code", redirect_uri: params.redirectUri }),
  });
  if (!res.ok) throw new Error("gmail_token_exchange_failed");
  const t = (await res.json()) as { access_token?: string; refresh_token?: string; expires_in?: number; scope?: string };
  if (!t.access_token) throw new Error("gmail_token_exchange_failed");
  const profileRes = await fetchFn("https://openidconnect.googleapis.com/v1/userinfo", { headers: { authorization: `Bearer ${t.access_token}` } });
  if (!profileRes.ok) throw new Error("gmail_profile_failed");
  const profile = (await profileRes.json()) as { email?: string };
  if (!profile.email) throw new Error("gmail_profile_failed");
  return { accessToken: t.access_token, refreshToken: t.refresh_token ?? null, expiresAt: new Date(Date.now() + (t.expires_in ?? 3600) * 1000), email: profile.email.trim().toLowerCase(), scope: t.scope ?? GMAIL_SCOPES };
}

export async function refreshGmailAccessToken(refreshToken: string, env: Record<string,string|undefined> = process.env, fetchFn: typeof fetch = fetch): Promise<{ accessToken: string; expiresAt: Date }> {
  const config = googleOAuthConfig(env);
  if (!config) throw new Error("Gmail OAuth is not configured.");
  const res = await fetchFn("https://oauth2.googleapis.com/token", {
    method: "POST", headers: { "content-type": "application/x-www-form-urlencoded" },
    body: new URLSearchParams({ client_id: config.clientId, client_secret: config.clientSecret, refresh_token: refreshToken, grant_type: "refresh_token" }),
  });
  if (!res.ok) throw new Error("Gmail connection expired. Reconnect Gmail in Services.");
  const t = (await res.json()) as { access_token?: string; expires_in?: number };
  if (!t.access_token) throw new Error("Gmail connection expired. Reconnect Gmail in Services.");
  return { accessToken: t.access_token, expiresAt: new Date(Date.now() + (t.expires_in ?? 3600) * 1000) };
}

function headerValue(headers: Array<{name?:string;value?:string}> | undefined, name: string) {
  return headers?.find((h) => h.name?.toLowerCase() === name.toLowerCase())?.value ?? "";
}
function decodeBody(data?: string) { return data ? Buffer.from(data.replace(/-/g,"+").replace(/_/g,"/"), "base64").toString("utf8") : ""; }
function bodyText(payload: any): string {
  if (!payload) return "";
  if (payload.mimeType === "text/plain" && payload.body?.data) return decodeBody(payload.body.data);
  for (const part of payload.parts ?? []) { const t = bodyText(part); if (t) return t; }
  return payload.body?.data ? decodeBody(payload.body.data).replace(/<[^>]+>/g, " ") : "";
}

export async function readGmailInbox(accessToken: string, limit = 10, fetchFn: typeof fetch = fetch) {
  const capped = Math.min(Math.max(limit, 1), 25);
  const listRes = await fetchFn(`https://gmail.googleapis.com/gmail/v1/users/me/messages?maxResults=${capped}`, { headers: { authorization: `Bearer ${accessToken}` }, signal: AbortSignal.timeout(20000) });
  if (!listRes.ok) throw new Error(listRes.status === 401 ? "Gmail connection expired. Reconnect Gmail in Services." : `Gmail read failed (${listRes.status}).`);
  const list = (await listRes.json()) as { messages?: Array<{ id: string; threadId?: string }> };
  const messages = [];
  for (const item of list.messages ?? []) {
    const res = await fetchFn(`https://gmail.googleapis.com/gmail/v1/users/me/messages/${encodeURIComponent(item.id)}?format=full`, { headers: { authorization: `Bearer ${accessToken}` }, signal: AbortSignal.timeout(20000) });
    if (!res.ok) continue;
    const m = (await res.json()) as any;
    messages.push({ id: m.id as string, threadId: (m.threadId ?? item.threadId ?? null) as string | null, sender: headerValue(m.payload?.headers, "From"), recipient: headerValue(m.payload?.headers, "To"), subject: headerValue(m.payload?.headers, "Subject"), snippet: String(m.snippet ?? ""), body: bodyText(m.payload).slice(0, 12000), receivedAt: m.internalDate ? new Date(Number(m.internalDate)).toISOString() : null });
  }
  return messages;
}

export function gmailRawMessage(input: { to: string; subject: string; body: string }) {
  const draft = draftEmail(input);
  const subject = /[^\x20-\x7e]/.test(draft.subject) ? `=?UTF-8?B?${Buffer.from(draft.subject).toString("base64")}?=` : draft.subject;
  const raw = [`To: ${draft.to}`, `Subject: ${subject}`, "MIME-Version: 1.0", 'Content-Type: text/plain; charset="UTF-8"', "", draft.body].join("\r\n");
  return Buffer.from(raw).toString("base64url");
}

export async function sendGmailEmail(accessToken: string, input: { to: string; subject: string; body: string }, fetchFn: typeof fetch = fetch) {
  const res = await fetchFn("https://gmail.googleapis.com/gmail/v1/users/me/messages/send", {
    method: "POST", signal: AbortSignal.timeout(20000),
    headers: { authorization: `Bearer ${accessToken}`, "content-type": "application/json" },
    body: JSON.stringify({ raw: gmailRawMessage(input) }),
  });
  if (!res.ok) throw new Error(res.status === 401 ? "Gmail connection expired. Reconnect Gmail in Services." : `Gmail send failed (${res.status}).`);
  const data = (await res.json().catch(() => ({}))) as { id?: string };
  return { sent: true, provider: "gmail", providerMessageId: data.id ?? null };
}
