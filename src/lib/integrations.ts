/**
 * Provider integrations for the agent workspace.
 *
 * Honesty rules:
 * - Agent browser: Hyperbrowser free credits first when its API key is
 *   set (fast real Chrome, finite credits), self-hosted Obscura on
 *   Render Free as perpetual backup, Browserless last. Set
 *   AGENT_BROWSER_PROVIDER=obscura to preserve Hyperbrowser credits.
 *   It is "connected" only when a provider key/endpoint is configured.
 * - TinyASR/on-device dictation is first choice in the UI. Whisper is an
 *   explicit server fallback and needs OPENAI_API_KEY or a self-hosted
 *   WHISPER_API_URL (OpenAI-compatible transcription endpoint).
 * - Email sending uses Brevo (transactional) or Gmail OAuth. Reading email
 *   requires Gmail OAuth; Brevo transactional sending alone cannot read an
 *   inbox. Drafts are persisted and sending requires owner approval.
 * - Without a WhatsApp Business number there is no API sending. We create a
 *   draft plus a wa.me deep link; the owner taps send from their own number.
 */

import WebSocket from "ws";

export type ServiceStatus = {
  configured: boolean;
  provider: string;
  detail: string;
};

export function integrationStatus(env: Record<string,string|undefined> = process.env) {
  const hyperbrowser = Boolean(env.HYPERBROWSER_API_KEY);
  const browserless = Boolean(env.BROWSERLESS_TOKEN || env.BROWSERLESS_API_KEY);
  const obscura = Boolean(
    env.OBSCURA_CDP_URL?.startsWith("wss://") &&
      env.OBSCURA_CDP_TOKEN &&
      new TextEncoder().encode(env.OBSCURA_CDP_TOKEN).byteLength >= 32,
  );
  const whisper = Boolean(env.OPENAI_API_KEY || env.WHISPER_API_URL);
  const brevo = Boolean(env.BREVO_API_KEY && env.MAIL_FROM);
  // A deployment-wide Gmail token would let every workspace read/send as one
  // mailbox. Gmail stays disabled until per-workspace OAuth connections exist.
  const gmail = false;
  return {
    browser: {
      configured: hyperbrowser || browserless || obscura,
      provider: hyperbrowser
        ? "Hyperbrowser cloud Chrome (free credits)"
        : obscura
          ? "Obscura (open source, self-hosted)"
          : "Browserless cloud CDP",
      detail: hyperbrowser
        ? `Hyperbrowser sessions configured${obscura ? " with Obscura backup" : ""}. Research is read-only and evidence is saved for approval.`
        : obscura
          ? "Obscura CDP endpoint configured. Research is read-only and evidence is saved for approval."
          : browserless
            ? "Browserless CDP configured as fallback. Research is read-only and evidence is saved for approval."
            : "Not connected. Add HYPERBROWSER_API_KEY or host Obscura on Render.",
    } satisfies ServiceStatus,
    voice: {
      configured: whisper,
      provider: "TinyASR on-device first, Whisper fallback",
      detail: whisper
        ? "On-device voice first. Whisper fallback is configured for recordings you approve sending."
        : "TinyASR/browser dictation on this device. Whisper fallback needs OPENAI_API_KEY or WHISPER_API_URL.",
    } satisfies ServiceStatus,
    email: {
      configured: brevo,
      provider: brevo ? "Brevo" : "Brevo",
      detail: brevo
        ? "Brevo can send approved drafts. Inbox reading needs per-workspace Gmail OAuth."
        : "Not connected. Add Brevo for sending. Gmail reading needs per-workspace OAuth.",
    } satisfies ServiceStatus,
    emailRead: {
      configured: gmail,
      provider: "Gmail OAuth",
      detail: "Disabled until per-workspace Gmail OAuth is connected; a shared mailbox token is never used.",
    } satisfies ServiceStatus,
    whatsapp: {
      configured: true,
      provider: "Draft + wa.me owner-send",
      detail:
        "No WhatsApp Business number needed. Pico drafts, you tap the wa.me link and send from your own number.",
    } satisfies ServiceStatus,
  };
}

export function toolsFromStatus(env: Record<string,string|undefined> = process.env) {
  const s = integrationStatus(env);
  return {
    chat: false,
    browser: s.browser.configured,
    voice: s.voice.configured,
    whatsapp: true,
    email: s.email.configured,
    emailRead: s.emailRead.configured,
    payment: false,
  };
}

const privateHost =
  /^(localhost|.*\.local|.*\.internal|127\.|10\.|192\.168\.|172\.(1[6-9]|2\d|3[01])\.|169\.254\.|100\.(6[4-9]|[7-9]\d|1[01]\d|12[0-7])\.|0\.|::1|::ffff:|fc|fd|fe80)/i;

export function validatePublicHttpsUrl(raw: string): URL {
  let url: URL;
  try {
    url = new URL(raw);
  } catch {
    throw new Error("Enter a valid HTTPS link.");
  }
  if (url.protocol !== "https:") throw new Error("Agent browser only opens HTTPS links.");
  if (url.username || url.password) throw new Error("Links with embedded credentials are blocked.");
  if (privateHost.test(url.hostname)) throw new Error("Private or local addresses are blocked.");
  return url;
}

export function normalizePhone(raw: string): string {
  const digits = raw.replace(/\D/g, "").replace(/^00/, "");
  if (digits.length === 10) return `91${digits}`;
  if (digits.length < 10 || digits.length > 15) throw new Error("Enter a valid WhatsApp number with country code.");
  return digits;
}

export function whatsappDraftLinks(phone: string, message: string) {
  const clean = message.trim().slice(0, 3500);
  if (!clean) throw new Error("Draft message is empty.");
  const number = phone.trim() ? normalizePhone(phone) : "";
  return {
    whatsappUrl: `https://wa.me/${number}?text=${encodeURIComponent(clean)}`,
    telegramUrl: `https://t.me/share/url?url=${encodeURIComponent("https://vyapaarsetu-ai.vercel.app")}&text=${encodeURIComponent(clean)}`,
    mailtoUrl: `mailto:?subject=${encodeURIComponent("VyapaarSetu message")}&body=${encodeURIComponent(clean)}`,
    copyText: clean,
    sending: "owner_taps_send" as const,
  };
}

export function draftEmail(input: { to: string; subject: string; body: string }) {
  const to = input.to.trim().toLowerCase();
  if (!/^\S+@\S+\.\S+$/.test(to) || to.length > 254) throw new Error("Enter a valid recipient email.");
  const subject = input.subject.trim().slice(0, 180);
  const body = input.body.trim().slice(0, 12000);
  if (!subject || !body) throw new Error("Email subject and body are required.");
  return { to, subject, body, status: "draft_awaiting_approval" as const };
}

export async function sendEmail(input: { to: string; subject: string; body: string }) {
  const draft = draftEmail(input);
  const env = process.env;
  if (env.BREVO_API_KEY && env.MAIL_FROM) {
    const res = await fetch("https://api.brevo.com/v3/smtp/email", {
      signal: AbortSignal.timeout(15000),
      method: "POST",
      headers: { "content-type": "application/json", "api-key": env.BREVO_API_KEY },
      body: JSON.stringify({
        sender: { email: env.MAIL_FROM, name: env.MAIL_FROM_NAME || "VyapaarSetu" },
        to: [{ email: draft.to }],
        subject: draft.subject,
        textContent: draft.body,
      }),
    });
    if (!res.ok) throw new Error(`Brevo send failed (${res.status}).`);
    const data = (await res.json().catch(() => ({}))) as { messageId?: string };
    return { sent: true, provider: "brevo", providerMessageId: data.messageId ?? null };
  }
  throw new Error("Email sending is not connected. Add Brevo with a verified sender.");
}

function decodeGmailBody(data?: string) {
  if (!data) return "";
  return Buffer.from(data.replace(/-/g, "+").replace(/_/g, "/"), "base64").toString("utf8");
}

function gmailText(payload: any): string {
  if (!payload) return "";
  if (payload.mimeType === "text/plain" && payload.body?.data) return decodeGmailBody(payload.body.data);
  for (const part of payload.parts ?? []) {
    const text = gmailText(part);
    if (text) return text;
  }
  return payload.body?.data ? decodeGmailBody(payload.body.data).replace(/<[^>]+>/g, " ") : "";
}

export async function readGmailInbox(_limit = 10): Promise<never> {
  throw new Error("Inbox reading is disabled until per-workspace Gmail OAuth is connected.");
}

export async function transcribeWithWhisper(audioDataUrl: string, language?: string) {
  const match = /^data:(audio\/[a-z0-9.+-]+);base64,([a-z0-9+/=]+)$/i.exec(audioDataUrl.trim());
  if (!match) throw new Error("Send a supported audio recording.");
  const bytes = Buffer.from(match[2], "base64");
  if (!bytes.length || bytes.length > 25 * 1024 * 1024) throw new Error("Audio must be under 25 MB.");
  const env = process.env;
  const endpoint = env.WHISPER_API_URL || "https://api.openai.com/v1/audio/transcriptions";
  const key = env.WHISPER_API_KEY || env.OPENAI_API_KEY;
  if (!env.WHISPER_API_URL && !key) throw new Error("Whisper fallback is not connected.");
  const ext = match[1].includes("mp4") ? "mp4" : match[1].includes("ogg") ? "ogg" : match[1].includes("wav") ? "wav" : "webm";
  const form = new FormData();
  form.append("file", new Blob([bytes], { type: match[1] }), `voice.${ext}`);
  form.append("model", env.WHISPER_MODEL || "whisper-1");
  if (language) form.append("language", language.slice(0, 5));
  if (!endpoint.startsWith("https://")) throw new Error("Whisper endpoint must use HTTPS.");
  const res = await fetch(endpoint, {
    signal: AbortSignal.timeout(30000),
    method: "POST",
    headers: key ? { authorization: `Bearer ${key}` } : undefined,
    body: form,
  });
  if (!res.ok) throw new Error(`Whisper transcription failed (${res.status}).`);
  const data = (await res.json()) as { text?: string };
  if (!data.text?.trim()) throw new Error("Whisper returned no transcript.");
  return { text: data.text.trim(), provider: env.WHISPER_API_URL ? "whisper-local" : "whisper-api" };
}

type CdpMessage = { id?: number; method?: string; params?: any; result?: any; error?: any; sessionId?: string };

export type BrowserProvider = "hyperbrowser" | "browserless" | "obscura";

export type BrowserConnectionConfig = {
  provider: BrowserProvider;
  url: string;
  headers: Record<string, string>;
};

export function browserProviderOrder(
  env: Record<string, string | undefined> = process.env,
): BrowserProvider[] {
  const configured: BrowserProvider[] = [];
  if (env.HYPERBROWSER_API_KEY) configured.push("hyperbrowser");
  if (env.OBSCURA_CDP_URL && env.OBSCURA_CDP_TOKEN) configured.push("obscura");
  if (env.BROWSERLESS_TOKEN || env.BROWSERLESS_API_KEY) configured.push("browserless");
  const preferred = env.AGENT_BROWSER_PROVIDER?.trim().toLowerCase() as BrowserProvider | undefined;
  if (preferred && configured.includes(preferred)) {
    return [preferred, ...configured.filter((provider) => provider !== preferred)];
  }
  return configured;
}

export async function createHyperbrowserSession(
  apiKey: string,
  fetchImpl: typeof fetch = fetch,
): Promise<{ id: string; wsEndpoint: string }> {
  const response = await fetchImpl("https://api.hyperbrowser.ai/api/session", {
    method: "POST",
    headers: { "content-type": "application/json", "x-api-key": apiKey },
    // Plain session only: no stealth, proxy or CAPTCHA solving. Five
    // minutes caps credit burn if stop ever fails; we stop in finally.
    body: JSON.stringify({ timeoutMinutes: 5, useStealth: false, useProxy: false }),
    signal: AbortSignal.timeout(20000),
  });
  if (!response.ok) {
    throw new Error(
      response.status === 401 || response.status === 403
        ? "Hyperbrowser API key was rejected. Check HYPERBROWSER_API_KEY in Vercel."
        : `Hyperbrowser session create failed (${response.status}).`,
    );
  }
  const data = (await response.json().catch(() => ({}))) as { id?: string; wsEndpoint?: string };
  if (!data.id || !data.wsEndpoint?.startsWith("wss://")) {
    throw new Error("Hyperbrowser returned no secure CDP endpoint.");
  }
  return { id: data.id, wsEndpoint: data.wsEndpoint };
}

export async function stopHyperbrowserSession(
  sessionId: string,
  apiKey: string,
  fetchImpl: typeof fetch = fetch,
): Promise<boolean> {
  try {
    const response = await fetchImpl(
      `https://api.hyperbrowser.ai/api/session/${encodeURIComponent(sessionId)}/stop`,
      {
        method: "PUT",
        headers: { "x-api-key": apiKey },
        signal: AbortSignal.timeout(10000),
      },
    );
    return response.ok;
  } catch {
    return false;
  }
}

export function browserConnectionConfig(
  env: Record<string, string | undefined> = process.env,
  provider?: BrowserProvider,
): BrowserConnectionConfig {
  const order = provider ? [provider] : browserProviderOrder(env);
  if (order[0] === "hyperbrowser") {
    // Hyperbrowser needs a session create first; runBrowserResearch does
    // that lifecycle. This config is only the resolved provider marker.
    if (!env.HYPERBROWSER_API_KEY) throw new Error("HYPERBROWSER_API_KEY is not set.");
    return { provider: "hyperbrowser", url: "wss://api.hyperbrowser.ai/api/session", headers: {} };
  }
  const raw = env.OBSCURA_CDP_URL;
  const token = env.OBSCURA_CDP_TOKEN;
  if (order[0] === "obscura" && raw && token) {
    if (new TextEncoder().encode(token).byteLength < 32) throw new Error("OBSCURA_CDP_TOKEN must be at least 32 bytes.");
    const url = new URL(raw);
    if (url.protocol !== "wss:") throw new Error("Obscura CDP endpoint must use wss:// in production.");
    url.searchParams.delete("token");
    return { provider: "obscura", url: url.toString(), headers: { Authorization: `Bearer ${token}` } };
  }
  const browserlessToken = env.BROWSERLESS_TOKEN || env.BROWSERLESS_API_KEY;
  if (order[0] === "browserless" && browserlessToken) {
    const url = new URL(env.BROWSERLESS_CDP_URL || "wss://production-sfo.browserless.io");
    if (url.protocol !== "wss:") throw new Error("Browserless CDP endpoint must use wss://.");
    // Bearer header keeps the token out of URLs/logs. Plain route only:
    // no stealth, proxy or CAPTCHA solving; free sessions cap at 2 minutes.
    url.searchParams.delete("token");
    url.searchParams.set("timeout", "110000");
    return { provider: "browserless", url: url.toString(), headers: { Authorization: `Bearer ${browserlessToken}` } };
  }
  throw new Error("Agent browser is not connected. Add HYPERBROWSER_API_KEY or host Obscura on Render.");
}

export function obscuraConnectionConfig(env: Record<string,string|undefined> = process.env) {
  const { url, headers } = browserConnectionConfig({ OBSCURA_CDP_URL: env.OBSCURA_CDP_URL, OBSCURA_CDP_TOKEN: env.OBSCURA_CDP_TOKEN }, "obscura");
  return { url, headers };
}

export function obscuraWarmupUrl(cdpUrl: string): string {
  const url = new URL(cdpUrl);
  if (url.protocol !== "wss:") throw new Error("Obscura CDP endpoint must use wss:// in production.");
  url.protocol = "https:";
  url.pathname = "/json/version";
  url.search = "";
  url.hash = "";
  return url.toString();
}

/**
 * Render Free spins down after 15 idle minutes and needs about a minute to
 * wake. An authenticated HTTPS discovery request wakes it before the CDP
 * WebSocket opens, so the first approved research job does not die on the
 * short WebSocket connect timeout. The token stays in the Bearer header.
 */
export async function warmUpObscura(
  connection: BrowserConnectionConfig,
  fetchImpl: typeof fetch = fetch,
): Promise<void> {
  if (connection.provider !== "obscura") return;
  let response: Response;
  try {
    response = await fetchImpl(obscuraWarmupUrl(connection.url), {
      headers: connection.headers,
      signal: AbortSignal.timeout(75000),
    });
  } catch {
    throw new Error("Agent browser host did not wake up. Check the Obscura service is live, then retry.");
  }
  if (response.status === 401 || response.status === 403) {
    throw new Error("Agent browser token was rejected by Obscura. Rotate OBSCURA_CDP_TOKEN in Render and Vercel.");
  }
  if (!response.ok) {
    throw new Error(`Agent browser host wake-up failed (${response.status}).`);
  }
}

async function runCdpResearch(
  connection: BrowserConnectionConfig,
  target: URL,
  input: { url: string; task: string },
) {
  await warmUpObscura(connection);
  const ws = new WebSocket(connection.url, { headers: connection.headers });
  let nextId = 1;
  const pending = new Map<number, { resolve: (v: any) => void; reject: (e: Error) => void }>();
  const events: CdpMessage[] = [];
  await new Promise<void>((resolve, reject) => {
    const timer = setTimeout(() => reject(new Error("Agent browser connection timed out.")), 10000);
    ws.addEventListener("open", () => { clearTimeout(timer); resolve(); }, { once: true });
    ws.addEventListener("error", () => { clearTimeout(timer); reject(new Error("Could not connect to agent browser.")); }, { once: true });
  });
  ws.addEventListener("message", (event) => {
    const msg = JSON.parse(String(event.data)) as CdpMessage;
    if (msg.id && pending.has(msg.id)) {
      const p = pending.get(msg.id)!;
      pending.delete(msg.id);
      if (msg.error) p.reject(new Error(msg.error.message || "Agent browser CDP error."));
      else p.resolve(msg.result);
    } else if (msg.method) events.push(msg);
  });
  const call = (method: string, params: Record<string, unknown> = {}, sessionId?: string) =>
    new Promise<any>((resolve, reject) => {
      const id = nextId++;
      pending.set(id, { resolve, reject });
      ws.send(JSON.stringify({ id, method, params, ...(sessionId ? { sessionId } : {}) }));
      setTimeout(() => {
        if (pending.delete(id)) reject(new Error(`Agent browser ${method} timed out.`));
      }, 30000);
    });
  try {
    const { targetId } = await call("Target.createTarget", { url: "about:blank" });
    const { sessionId } = await call("Target.attachToTarget", { targetId, flatten: true });
    await call("Page.enable", {}, sessionId);
    await call("Runtime.enable", {}, sessionId);
    await call("Page.navigate", { url: target.toString() }, sessionId);
    await new Promise((r) => setTimeout(r, 3500));
    const evaluated = await call(
      "Runtime.evaluate",
      {
        expression: `({url:location.href,title:document.title,text:(document.body?.innerText||'').slice(0,12000),links:[...document.querySelectorAll('a[href]')].slice(0,40).map(a=>({text:(a.textContent||'').trim().slice(0,160),href:a.href}))})`,
        returnByValue: true,
        awaitPromise: true,
      },
      sessionId,
    );
    const value = evaluated?.result?.value ?? {};
    validatePublicHttpsUrl(String(value.url || target.toString()));
    let screenshot: string | null = null;
    try {
      const shot = await call("Page.captureScreenshot", { format: "png", captureBeyondViewport: false }, sessionId);
      screenshot = shot?.data && shot.data.length <= 2_000_000 ? `data:image/png;base64,${shot.data}` : null;
    } catch { screenshot = null; }
    await call("Target.closeTarget", { targetId }).catch(() => null);
    return {
      provider: connection.provider,
      task: input.task.trim().slice(0, 1000),
      requestedUrl: target.toString(),
      finalUrl: String(value.url || target.toString()),
      title: String(value.title || ""),
      text: String(value.text || "").slice(0, 12000),
      links: Array.isArray(value.links) ? value.links : [],
      screenshot,
      readOnly: true,
      externalActionTaken: false,
      approvalRequiredBeforeExternalAction: true,
    };
  } finally {
    ws.close();
  }
}

/**
 * Owner approval is enforced by the workspace route before this runs.
 * Providers are tried in order (Hyperbrowser free credits, Obscura
 * Render backup, Browserless last) because research is read-only, so a
 * failed attempt can safely fall through to the next provider.
 */
export async function runBrowserResearch(input: { url: string; task: string }) {
  const target = validatePublicHttpsUrl(input.url);
  const order = browserProviderOrder();
  if (!order.length) {
    throw new Error("Agent browser is not connected. Add HYPERBROWSER_API_KEY or host Obscura on Render.");
  }
  const failures: string[] = [];
  for (const provider of order) {
    let sessionId: string | null = null;
    try {
      let connection: BrowserConnectionConfig;
      if (provider === "hyperbrowser") {
        const apiKey = process.env.HYPERBROWSER_API_KEY!;
        const session = await createHyperbrowserSession(apiKey);
        sessionId = session.id;
        // wsEndpoint is a per-session secure CDP URL; the API key itself
        // is never sent over the WebSocket or stored in evidence.
        connection = { provider, url: session.wsEndpoint, headers: {} };
      } else {
        connection = browserConnectionConfig(process.env, provider);
      }
      return await runCdpResearch(connection, target, input);
    } catch (error) {
      failures.push(`${provider}: ${error instanceof Error ? error.message : "failed"}`);
    } finally {
      if (sessionId && process.env.HYPERBROWSER_API_KEY) {
        await stopHyperbrowserSession(sessionId, process.env.HYPERBROWSER_API_KEY);
      }
    }
  }
  throw new Error(`Agent browser research failed (${failures.join("; ")}).`);
}

// Backwards-compatible name for existing workspace route/tests.
export const runObscuraResearch = runBrowserResearch;
