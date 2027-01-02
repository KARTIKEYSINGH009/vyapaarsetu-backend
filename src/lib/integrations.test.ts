import assert from "node:assert/strict";
import test from "node:test";
import {
  browserConnectionConfig,
  browserProviderOrder,
  createHyperbrowserSession,
  stopHyperbrowserSession,
  draftEmail,
  sendEmail,
  integrationStatus,
  normalizePhone,
  obscuraConnectionConfig,
  obscuraWarmupUrl,
  toolsFromStatus,
  transcribeWithWhisper,
  whisperConfig,
  warmUpObscura,
  validatePublicHttpsUrl,
  whatsappDraftLinks,
} from "./integrations";

test("integration status is honest without keys", () => {
  const status = integrationStatus({});
  assert.equal(status.browser.configured, false);
  assert.equal(status.voice.configured, false);
  assert.equal(status.email.configured, false);
  assert.equal(status.whatsapp.configured, true);
  assert.match(status.whatsapp.detail, /own number/);
});

test("integration status detects configured providers", () => {
  const env = {
    OBSCURA_CDP_URL: "wss://browser.example.com/devtools/browser",
    OBSCURA_CDP_TOKEN: "0123456789abcdef0123456789abcdef",
    OPENAI_API_KEY: "test",
    BREVO_API_KEY: "test",
    MAIL_FROM: "hello@example.com",
    GMAIL_REFRESH_TOKEN: "test",
    GOOGLE_CLIENT_ID: "id",
    GOOGLE_CLIENT_SECRET: "secret",
  };
  assert.deepEqual(toolsFromStatus(env), {
    chat: true,
    browser: true,
    voice: true,
    whatsapp: true,
    email: true,
    emailRead: true,
    payment: false,
  });
  assert.equal(integrationStatus({ GROQ_API_KEY: "gsk-test" }).chat.provider, "Groq LLM (free tier)");
  assert.equal(toolsFromStatus({ GROQ_API_KEY: "gsk-test" }).chat, true);
});

test("Obscura token travels in Bearer header, never the URL", () => {
  const token = "0123456789abcdef0123456789abcdef";
  const config = obscuraConnectionConfig({
    OBSCURA_CDP_URL: "wss://browser.example.com/devtools/browser?token=leaked",
    OBSCURA_CDP_TOKEN: token,
  });
  assert.equal(config.url, "wss://browser.example.com/devtools/browser");
  assert.equal(config.headers.Authorization, `Bearer ${token}`);
  assert.throws(() =>
    obscuraConnectionConfig({
      OBSCURA_CDP_URL: "wss://browser.example.com/devtools/browser",
      OBSCURA_CDP_TOKEN: "too-short",
    }),
  );
});

test("Obscura warm-up wakes Render Free over HTTPS with Bearer header", async () => {
  const token = "0123456789abcdef0123456789abcdef";
  assert.equal(
    obscuraWarmupUrl("wss://vyapaarsetu-obscura.onrender.com/devtools/browser?token=leaked"),
    "https://vyapaarsetu-obscura.onrender.com/json/version",
  );
  let seenUrl = "";
  let seenAuth = "";
  await warmUpObscura(
    {
      provider: "obscura",
      url: "wss://vyapaarsetu-obscura.onrender.com/devtools/browser",
      headers: { Authorization: `Bearer ${token}` },
    },
    async (input, init) => {
      seenUrl = String(input);
      seenAuth = String((init?.headers as Record<string, string>).Authorization);
      return new Response("{}", { status: 200 });
    },
  );
  assert.equal(seenUrl, "https://vyapaarsetu-obscura.onrender.com/json/version");
  assert.equal(seenAuth, `Bearer ${token}`);
  await assert.rejects(
    warmUpObscura(
      {
        provider: "obscura",
        url: "wss://vyapaarsetu-obscura.onrender.com/devtools/browser",
        headers: { Authorization: `Bearer ${token}` },
      },
      async () => new Response("no", { status: 401 }),
    ),
    /token was rejected/,
  );
});

test("Obscura wins over Browserless; Browserless is fallback only", () => {
  const config = browserConnectionConfig({
    BROWSERLESS_TOKEN: "free-token",
    OBSCURA_CDP_URL: "wss://browser.example.com/devtools/browser",
    OBSCURA_CDP_TOKEN: "0123456789abcdef0123456789abcdef",
  });
  assert.equal(config.provider, "obscura");
  assert.equal(config.url, "wss://browser.example.com/devtools/browser");
  const fallback = browserConnectionConfig({ BROWSERLESS_TOKEN: "free-token" });
  assert.equal(fallback.provider, "browserless");
  assert.equal(fallback.url, "wss://production-sfo.browserless.io/?timeout=110000");
  assert.equal(fallback.headers.Authorization, "Bearer free-token");
  assert.equal(integrationStatus({ BROWSERLESS_TOKEN: "free-token" }).browser.configured, true);
  assert.match(integrationStatus({ BROWSERLESS_TOKEN: "free-token" }).browser.provider, /Browserless/);
  assert.match(integrationStatus({
    BROWSERLESS_TOKEN: "free-token",
    OBSCURA_CDP_URL: "wss://browser.example.com/devtools/browser",
    OBSCURA_CDP_TOKEN: "0123456789abcdef0123456789abcdef",
  }).browser.provider, /Obscura/);
});

test("browser URL guard blocks private and credential links", () => {
  assert.equal(validatePublicHttpsUrl("https://example.com/page").hostname, "example.com");
  assert.throws(() => validatePublicHttpsUrl("http://example.com"));
  assert.throws(() => validatePublicHttpsUrl("https://127.0.0.1/admin"));
  assert.throws(() => validatePublicHttpsUrl("https://user:pass@example.com"));
});

test("whatsapp draft uses wa.me owner-send without business number", () => {
  assert.equal(normalizePhone("98765 43210"), "919876543210");
  const links = whatsappDraftLinks("+91 98765 43210", "Hello, price please?");
  assert.match(links.whatsappUrl, /^https:\/\/wa\.me\/919876543210\?text=/);
  assert.equal(links.sending, "owner_taps_send");
  assert.match(links.telegramUrl, /^https:\/\/t\.me\/share\/url/);
});

test("email draft requires approval state", () => {
  assert.equal(
    draftEmail({ to: "Supplier@Example.com", subject: "Quote", body: "Please share price." }).status,
    "draft_awaiting_approval",
  );
  assert.throws(() => draftEmail({ to: "bad", subject: "x", body: "y" }));
});

test("Hyperbrowser is primary with Obscura backup; provider override preserves credits", () => {
  const env = {
    HYPERBROWSER_API_KEY: "hb-test",
    OBSCURA_CDP_URL: "wss://browser.example.com/devtools/browser",
    OBSCURA_CDP_TOKEN: "0123456789abcdef0123456789abcdef",
    BROWSERLESS_TOKEN: "free-token",
  };
  assert.deepEqual(browserProviderOrder(env), ["hyperbrowser", "obscura", "browserless"]);
  assert.deepEqual(browserProviderOrder({ ...env, AGENT_BROWSER_PROVIDER: "obscura" }), [
    "obscura",
    "hyperbrowser",
    "browserless",
  ]);
  assert.equal(browserConnectionConfig(env).provider, "hyperbrowser");
  assert.match(integrationStatus(env).browser.provider, /Hyperbrowser/);
  assert.match(integrationStatus(env).browser.detail, /Obscura backup/);
});

test("Hyperbrowser session lifecycle uses x-api-key, plain session, explicit stop", async () => {
  const calls: Array<{ url: string; method?: string; key?: string; body?: string }> = [];
  const fetchImpl = async (input: any, init: any = {}) => {
    calls.push({
      url: String(input),
      method: init.method,
      key: init.headers?.["x-api-key"],
      body: init.body,
    });
    if (String(input).endsWith("/stop")) return new Response('{"success":true}', { status: 200 });
    return new Response(
      JSON.stringify({ id: "sess-1", wsEndpoint: "wss://connect.hyperbrowser.ai/session" }),
      { status: 200 },
    );
  };
  const session = await createHyperbrowserSession("hb-test", fetchImpl as typeof fetch);
  assert.equal(session.id, "sess-1");
  assert.equal(calls[0].url, "https://api.hyperbrowser.ai/api/session");
  assert.equal(calls[0].key, "hb-test");
  assert.deepEqual(JSON.parse(calls[0].body!), {
    timeoutMinutes: 5,
    useStealth: false,
    useProxy: false,
  });
  assert.equal(await stopHyperbrowserSession(session.id, "hb-test", fetchImpl as typeof fetch), true);
  assert.equal(calls[1].url, "https://api.hyperbrowser.ai/api/session/sess-1/stop");
  assert.equal(calls[1].method, "PUT");
  await assert.rejects(
    createHyperbrowserSession("bad", async () => new Response("no", { status: 401 })),
    /API key was rejected/,
  );
});

test("Groq Whisper is the server fallback behind TinyASR, no TTS", async () => {
  const env = { GROQ_API_KEY: "gsk-test", OPENAI_API_KEY: "sk-test" };
  assert.deepEqual(whisperConfig(env), {
    provider: "groq-whisper",
    endpoint: "https://api.groq.com/openai/v1/audio/transcriptions",
    key: "gsk-test",
    model: "whisper-large-v3-turbo",
  });
  assert.equal(whisperConfig({ ...env, GROQ_WHISPER_MODEL: "whisper-large-v3" })?.model, "whisper-large-v3");
  assert.equal(whisperConfig({ WHISPER_API_URL: "https://whisper.example.com/v1/audio/transcriptions" })?.provider, "whisper-local");
  assert.equal(whisperConfig({}), null);
  const status = integrationStatus({ GROQ_API_KEY: "gsk-test" });
  assert.equal(status.voice.configured, true);
  assert.match(status.voice.provider, /TinyASR on-device first, Groq Whisper fallback/);
  assert.match(status.voice.detail, /no text-to-speech/);
  assert.match(integrationStatus({}).voice.detail, /GROQ_API_KEY/);

  const audio = `data:audio/webm;base64,${Buffer.from("fake-audio").toString("base64")}`;
  let seenUrl = "";
  let seenAuth = "";
  let seenModel = "";
  const result = await transcribeWithWhisper(audio, "hi", env, async (input: any, init: any = {}) => {
    seenUrl = String(input);
    seenAuth = String(init.headers.authorization);
    seenModel = String((init.body as FormData).get("model"));
    assert.equal((init.body as FormData).get("language"), "hi");
    return new Response(JSON.stringify({ text: "  namaste vyapaar  " }), { status: 200 });
  });
  assert.equal(seenUrl, "https://api.groq.com/openai/v1/audio/transcriptions");
  assert.equal(seenAuth, "Bearer gsk-test");
  assert.equal(seenModel, "whisper-large-v3-turbo");
  assert.deepEqual(result, { text: "namaste vyapaar", provider: "groq-whisper", model: "whisper-large-v3-turbo" });
  await assert.rejects(
    transcribeWithWhisper(audio, undefined, env, async () => new Response("no", { status: 401 })),
    /Groq API key was rejected/,
  );
  await assert.rejects(
    transcribeWithWhisper(audio, undefined, env, async () => new Response("slow", { status: 429 })),
    /rate limit/,
  );
  await assert.rejects(transcribeWithWhisper(audio, undefined, {}), /GROQ_API_KEY/);
});

test("Brevo send uses verified sender and honest rejection", async () => {
  let seen: any;
  const ok = await sendEmail({ to: "a@b.com", subject: "Hi", body: "Body" },
    { BREVO_API_KEY: "xkeysib-test", MAIL_FROM: "hello@vyapaarsetu.example", MAIL_FROM_NAME: "VyapaarSetu" },
    async (input: any, init: any = {}) => { seen = { url: String(input), headers: init.headers, body: JSON.parse(init.body) }; return new Response('{"messageId":"m1"}', { status: 201 }); });
  assert.equal(ok.provider, "brevo"); assert.equal(seen.url, "https://api.brevo.com/v3/smtp/email");
  assert.equal(seen.body.sender.email, "hello@vyapaarsetu.example");
  await assert.rejects(sendEmail({ to: "a@b.com", subject: "Hi", body: "B" }, { BREVO_API_KEY: "bad", MAIL_FROM: "h@x.example" },
    async () => new Response("no", { status: 401 })), /verified sender was rejected/);
  await assert.rejects(sendEmail({ to: "a@b.com", subject: "Hi", body: "B" }, {}), /Connect Gmail/);
});
