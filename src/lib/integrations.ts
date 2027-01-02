/**
 * Provider integrations for the agent workspace.
 *
 * Honesty rules:
 * - Agent browser: Hyperbrowser free credits first when its API key is
 *   set (fast real Chrome, finite credits), self-hosted Obscura on
 *   Render Free as perpetual backup, Browserless last. Set
 *   AGENT_BROWSER_PROVIDER=obscura to preserve Hyperbrowser credits.
 *   It is "connected" only when a provider key/endpoint is configured.
 * - TinyASR/on-device dictation is first choice in the UI. Groq Whisper
 *   is the explicit server fallback (GROQ_API_KEY, free tier); a
 *   self-hosted WHISPER_API_URL or OPENAI_API_KEY can stand in instead.
 *   Speech-to-text only: no text-to-speech anywhere.
 * - Email: Brevo transactional send (verified sender) and/or per-workspace
 *   per-workspace Gmail OAuth read+send (src/lib/gmail.ts, tokens encrypted per workspace).
 *   Drafts are persisted and sending requires owner approval of exact draft.
 * - LLM: Groq free tier primary (same GROQ_API_KEY as Whisper), then Gemini,
 *   then OpenAI; deterministic fallback labelled when no key.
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
  const groqWhisper = Boolean(env.GROQ_API_KEY);
  const whisper = Boolean(groqWhisper || env.OPENAI_API_KEY || env.WHISPER_API_URL);
  const brevo = Boolean(env.BREVO_API_KEY && env.MAIL_FROM);
  // Gmail OAuth app configured (same Google client as sign-in). Actual
  // read/send also needs that workspace to connect its own mailbox;
  // a deployment-wide Gmail token is never accepted.
  const gmailApp = Boolean((env.AUTH_GOOGLE_ID || env.GOOGLE_CLIENT_ID) && (env.AUTH_GOOGLE_SECRET || env.GOOGLE_CLIENT_SECRET));
  const llm = Boolean(env.GROQ_API_KEY || env.GEMINI_API_KEY || env.OPENAI_API_KEY);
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
      provider: groqWhisper
        ? "TinyASR on-device first, Groq Whisper fallback"
        : "TinyASR on-device first, Whisper fallback",
      detail: whisper
        ? `On-device voice first. ${groqWhisper ? "Groq Whisper" : "Whisper"} fallback is configured for recordings you approve sending. Text replies only, no text-to-speech.`
        : "TinyASR/browser dictation on this device. Groq Whisper fallback needs GROQ_API_KEY.",
    } satisfies ServiceStatus,
    chat: {
      configured: llm,
      provider: env.GROQ_API_KEY ? "Groq LLM (free tier)" : env.GEMINI_API_KEY ? "Gemini" : env.OPENAI_API_KEY ? "OpenAI" : "Guided deterministic mode",
      detail: llm
        ? "Live LLM chat, extraction and negotiation. Drafts only; sending or spending still needs your approval."
        : "No LLM key. Guided deterministic responses, labelled as such.",
    } satisfies ServiceStatus,
    email: {
      configured: brevo || gmailApp,
      provider: brevo ? "Brevo send · Gmail OAuth read/send" : "Gmail OAuth read/send",
      detail: brevo
        ? "Brevo sends approved drafts from the verified sender. Connect Gmail per workspace to read and send from your own mailbox."
        : gmailApp
          ? "Connect Gmail for this workspace to read and send approved drafts. Brevo verified sender not added yet."
          : "Not connected. Add Brevo verified sender, or configure Google OAuth for per-workspace Gmail.",
    } satisfies ServiceStatus,
    emailRead: {
      configured: gmailApp,
      provider: "Gmail OAuth (per workspace)",
      detail: gmailApp
        ? "Connect Gmail in Services; each workspace reads only its own mailbox. A shared mailbox token is never used."
        : "Google OAuth app not configured; inbox reading unavailable.",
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
    chat: s.chat.configured,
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

export async function sendEmail(input: { to: string; subject: string; body: string }, env: Record<string,string|undefined> = process.env, fetchImpl: typeof fetch = fetch) {
  const draft = draftEmail(input);
  if (env.BREVO_API_KEY && env.MAIL_FROM) {
    const res = await fetchImpl("https://api.brevo.com/v3/smtp/email", {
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
    if (!res.ok) throw new Error(res.status===401||res.status===403 ? "Brevo API key or verified sender was rejected. Check BREVO_API_KEY and MAIL_FROM." : `Brevo send failed (${res.status}).`);
    const data = (await res.json().catch(() => ({}))) as { messageId?: string };
    return { sent: true, provider: "brevo", providerMessageId: data.messageId ?? null };
  }
  throw new Error("Email sending is not connected. Connect Gmail for this workspace, or add Brevo with a verified sender.");
}


export type WhisperProvider = "groq-whisper" | "whisper-local" | "whisper-api";

export function whisperConfig(
  env: Record<string, string | undefined> = process.env,
): { provider: WhisperProvider; endpoint: string; key?: string; model: string } | null {
  // Groq first: free tier, OpenAI-compatible, whisper-large-v3-turbo is
  // multilingual and fast. TinyASR stays primary in the UI; this only
  // runs for a recording the owner approves sending. No TTS anywhere.
  if (env.GROQ_API_KEY) {
    return {
      provider: "groq-whisper",
      endpoint: "https://api.groq.com/openai/v1/audio/transcriptions",
      key: env.GROQ_API_KEY,
      model: env.GROQ_WHISPER_MODEL || "whisper-large-v3-turbo",
    };
  }
  if (env.WHISPER_API_URL) {
    return {
      provider: "whisper-local",
      endpoint: env.WHISPER_API_URL,
      key: env.WHISPER_API_KEY,
      model: env.WHISPER_MODEL || "whisper-1",
    };
  }
  if (env.OPENAI_API_KEY) {
    return {
      provider: "whisper-api",
      endpoint: "https://api.openai.com/v1/audio/transcriptions",
      key: env.OPENAI_API_KEY,
      model: env.WHISPER_MODEL || "whisper-1",
    };
  }
  return null;
}

export async function transcribeWithWhisper(
  audioDataUrl: string,
  language?: string,
  env: Record<string, string | undefined> = process.env,
  fetchImpl: typeof fetch = fetch,
) {
  const match = /^data:(audio\/[a-z0-9.+-]+);base64,([a-z0-9+/=]+)$/i.exec(audioDataUrl.trim());
  if (!match) throw new Error("Send a supported audio recording.");
  const bytes = Buffer.from(match[2], "base64");
  if (!bytes.length || bytes.length > 25 * 1024 * 1024) throw new Error("Audio must be under 25 MB.");
  const config = whisperConfig(env);
  if (!config) throw new Error("Whisper fallback is not connected. Add GROQ_API_KEY.");
  if (!config.endpoint.startsWith("https://")) throw new Error("Whisper endpoint must use HTTPS.");
  const ext = match[1].includes("mp4") ? "mp4" : match[1].includes("ogg") ? "ogg" : match[1].includes("wav") ? "wav" : "webm";
  const form = new FormData();
  form.append("file", new Blob([bytes], { type: match[1] }), `voice.${ext}`);
  form.append("model", config.model);
  form.append("response_format", "json");
  if (language) form.append("language", language.slice(0, 5));
  const res = await fetchImpl(config.endpoint, {
    signal: AbortSignal.timeout(30000),
    method: "POST",
    headers: config.key ? { authorization: `Bearer ${config.key}` } : undefined,
    body: form,
  });
  if (res.status === 401 || res.status === 403) {
    throw new Error(
      config.provider === "groq-whisper"
        ? "Groq API key was rejected. Check GROQ_API_KEY in Vercel."
        : "Whisper API key was rejected.",
    );
  }
  if (res.status === 429) throw new Error("Whisper free-tier rate limit reached. Retry shortly or use TinyASR on-device voice.");
  if (!res.ok) throw new Error(`Whisper transcription failed (${res.status}).`);
  const data = (await res.json().catch(() => ({}))) as { text?: string };
  if (!data.text?.trim()) throw new Error("Whisper returned no transcript.");
  return { text: data.text.trim(), provider: config.provider, model: config.model };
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
