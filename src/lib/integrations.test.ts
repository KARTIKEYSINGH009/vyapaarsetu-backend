import assert from "node:assert/strict";
import test from "node:test";
import {
  browserConnectionConfig,
  draftEmail,
  integrationStatus,
  normalizePhone,
  obscuraConnectionConfig,
  obscuraWarmupUrl,
  toolsFromStatus,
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
    chat: false,
    browser: true,
    voice: true,
    whatsapp: true,
    email: true,
    emailRead: false,
    payment: false,
  });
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
