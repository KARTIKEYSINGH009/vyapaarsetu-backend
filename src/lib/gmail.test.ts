import assert from "node:assert/strict";
import test from "node:test";
import { decryptToken, encryptToken, gmailAuthorizeUrl, gmailRawMessage, readGmailInbox, sendGmailEmail } from "./gmail";
import { chatText } from "./llm";

const env = { SESSION_SECRET: "s".repeat(40) };

test("Gmail tokens encrypt at rest and round-trip", () => {
  const enc = encryptToken("refresh-secret-value", env);
  assert.doesNotMatch(enc, /refresh-secret/);
  assert.equal(decryptToken(enc, env), "refresh-secret-value");
  assert.throws(() => decryptToken(enc, { SESSION_SECRET: "x".repeat(40) }));
});

test("Gmail authorize URL is offline, scoped, PKCE", () => {
  const url = new URL(gmailAuthorizeUrl({ clientId: "id", redirectUri: "https://vyapaarsetu-ai.vercel.app/api/integrations/gmail/callback", state: "st", codeChallenge: "ch" }));
  assert.equal(url.searchParams.get("access_type"), "offline");
  assert.match(url.searchParams.get("scope")!, /gmail\.readonly/);
  assert.match(url.searchParams.get("scope")!, /gmail\.send/);
  assert.equal(url.searchParams.get("code_challenge_method"), "S256");
});

test("Gmail read parses workspace mailbox messages", async () => {
  const body = Buffer.from("Price please").toString("base64url");
  const fetchFn = async (input: any) => String(input).includes("maxResults")
    ? new Response(JSON.stringify({ messages: [{ id: "m1", threadId: "t1" }] }), { status: 200 })
    : new Response(JSON.stringify({ id: "m1", threadId: "t1", snippet: "Price", internalDate: "1767225600000", payload: { mimeType: "text/plain", body: { data: body }, headers: [{ name: "From", value: "s@x.com" }, { name: "To", value: "o@x.com" }, { name: "Subject", value: "Quote" }] } }), { status: 200 });
  const messages = await readGmailInbox("tok", 5, fetchFn as typeof fetch);
  assert.equal(messages[0].subject, "Quote");
  assert.equal(messages[0].body, "Price please");
});

test("Gmail send requires draft shape and posts raw message", async () => {
  assert.match(Buffer.from(gmailRawMessage({ to: "a@b.com", subject: "Hi", body: "Body" }), "base64url").toString(), /To: a@b\.com/);
  let seen: any;
  const sent = await sendGmailEmail("tok", { to: "a@b.com", subject: "Hi", body: "Body" }, async (input: any, init: any = {}) => {
    seen = { url: String(input), auth: init.headers.authorization };
    return new Response('{"id":"g1"}', { status: 200 });
  });
  assert.equal(sent.provider, "gmail");
  assert.match(seen.url, /messages\/send/);
  assert.equal(seen.auth, "Bearer tok");
});

test("Groq LLM chat uses free OpenAI-compatible endpoint", async () => {
  let seen: any;
  const result = await chatText({ system: "sys", user: "hello", env: { GROQ_API_KEY: "gsk-test" },
    fetchImpl: async (input: any, init: any = {}) => {
      seen = { url: String(input), auth: init.headers.authorization, body: JSON.parse(init.body) };
      return new Response(JSON.stringify({ choices: [{ message: { content: '{"reply":"Namaste, tell me what you sell."}' } }] }), { status: 200 });
    } });
  assert.equal(result.provider, "groq");
  assert.equal(seen.url, "https://api.groq.com/openai/v1/chat/completions");
  assert.equal(seen.body.model, "openai/gpt-oss-120b");
  assert.match(result.text, /Namaste/);
});


test("Groq retired model env is normalized and 404 falls back", async () => {
  const models: string[] = [];
  const result = await chatText({ system: "sys", user: "hello", env: { GROQ_API_KEY: "gsk-test", GROQ_LLM_MODEL: "llama-3.3-70b-versatile" },
    fetchImpl: async (_input: any, init: any = {}) => {
      const body = JSON.parse(init.body); models.push(body.model);
      if (models.length === 1) return new Response('{"error":{"code":"model_not_found"}}', { status: 404 });
      return new Response(JSON.stringify({ choices: [{ message: { content: '{"reply":"fallback ok"}' } }] }), { status: 200 });
    } });
  assert.deepEqual(models, ["openai/gpt-oss-120b", "openai/gpt-oss-20b"]);
  assert.equal(result.model, "openai/gpt-oss-20b");
});
