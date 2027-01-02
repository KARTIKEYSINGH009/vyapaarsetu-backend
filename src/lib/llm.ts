import { z } from "zod";

/**
 * LLM provider layer. Plain fetch, no SDK.
 *
 * - GROQ_API_KEY set    -> Groq free tier (api.groq.com, OpenAI-compatible),
 *   model from GROQ_LLM_MODEL (default openai/gpt-oss-120b).
 * - else GEMINI_API_KEY -> Gemini, model from GEMINI_MODEL.
 * - else OPENAI_API_KEY -> OpenAI chat completions.
 * - neither             -> null; callers must use their honest fallback.
 *
 * Keys are read from the environment at call time and never logged.
 * Responses are structured JSON, validated with zod by the caller schema.
 */

export type LlmProvider = "groq" | "gemini" | "openai";
export const llmProviderLabel = (p: LlmProvider) => p === "groq" ? "Groq" : p === "gemini" ? "Gemini" : "OpenAI";

export interface LlmConfig {
  provider: LlmProvider;
  model: string;
  apiKey: string;
}

type Env = Record<string, string | undefined>;

const RETIRED_GROQ_MODELS: Record<string,string> = {
  "llama-3.3-70b-versatile": "openai/gpt-oss-120b",
  "llama-3.1-8b-instant": "openai/gpt-oss-20b",
  "qwen/qwen3.6-27b": "openai/gpt-oss-120b",
};
export function normalizeGroqModel(model?: string): string {
  const m = model?.trim() || "openai/gpt-oss-120b";
  return RETIRED_GROQ_MODELS[m] ?? m;
}
export function getLlmConfig(env: Env = process.env): LlmConfig | null {
  const groqKey = env.GROQ_API_KEY?.trim();
  if (groqKey) return { provider: "groq", model: normalizeGroqModel(env.GROQ_LLM_MODEL), apiKey: groqKey };
  const geminiKey = env.GEMINI_API_KEY?.trim();
  if (geminiKey) {
    return {
      provider: "gemini",
      model: env.GEMINI_MODEL?.trim() || "gemini-2.5-flash",
      apiKey: geminiKey,
    };
  }
  const openaiKey = env.OPENAI_API_KEY?.trim();
  if (openaiKey) {
    return {
      provider: "openai",
      model: env.OPENAI_MODEL?.trim() || "gpt-4o-mini",
      apiKey: openaiKey,
    };
  }
  return null;
}

export class LlmError extends Error {
  status?: number;
  constructor(message: string, status?: number) {
    super(message);
    this.name = "LlmError";
    this.status = status;
  }
}

export interface ChatJsonOptions {
  system: string;
  user: string;
  /** Per-attempt timeout. Default 20s; one retry on failure. */
  timeoutMs?: number;
  fetchImpl?: typeof fetch;
  env?: Env;
  config?: LlmConfig;
}

function extractJson(text: string): unknown {
  const trimmed = text.trim().replace(/^```(?:json)?\s*/i, "").replace(/\s*```$/, "");
  try {
    return JSON.parse(trimmed);
  } catch {
    const start = trimmed.indexOf("{");
    const end = trimmed.lastIndexOf("}");
    if (start >= 0 && end > start) return JSON.parse(trimmed.slice(start, end + 1));
    throw new LlmError("LLM response was not valid JSON.");
  }
}

async function callGemini(
  config: LlmConfig,
  system: string,
  user: string,
  signal: AbortSignal,
  fetchImpl: typeof fetch,
): Promise<string> {
  const url =
    `https://generativelanguage.googleapis.com/v1beta/models/` +
    `${encodeURIComponent(config.model)}:generateContent`;
  const res = await fetchImpl(url, {
    method: "POST",
    signal,
    headers: { "content-type": "application/json", "x-goog-api-key": config.apiKey },
    body: JSON.stringify({
      systemInstruction: { parts: [{ text: system }] },
      contents: [{ role: "user", parts: [{ text: user }] }],
      generationConfig: {
        temperature: 0.7,
        maxOutputTokens: 700,
        responseMimeType: "application/json",
      },
    }),
  });
  if (!res.ok) throw new LlmError(`Gemini request failed (HTTP ${res.status}).`, res.status);
  const data = (await res.json()) as {
    candidates?: Array<{ content?: { parts?: Array<{ text?: string }> } }>;
  };
  const text = data.candidates?.[0]?.content?.parts?.map((p) => p.text ?? "").join("");
  if (!text) throw new LlmError("Gemini returned an empty response.");
  return text;
}

async function callOpenAiCompatible(
  config: LlmConfig,
  system: string,
  user: string,
  signal: AbortSignal,
  fetchImpl: typeof fetch,
): Promise<string> {
  const endpoint = config.provider === "groq" ? "https://api.groq.com/openai/v1/chat/completions" : "https://api.openai.com/v1/chat/completions";
  const res = await fetchImpl(endpoint, {
    method: "POST",
    signal,
    headers: {
      "content-type": "application/json",
      authorization: `Bearer ${config.apiKey}`,
    },
    body: JSON.stringify({
      model: config.model,
      temperature: 0.7,
      max_tokens: 700,
      response_format: { type: "json_object" },
      messages: [
        { role: "system", content: system },
        { role: "user", content: user },
      ],
    }),
  });
  if (!res.ok) throw new LlmError(res.status===429 ? `${llmProviderLabel(config.provider)} free-tier rate limit reached. Retry shortly.` : res.status===404 && config.provider==="groq" ? `Groq model ${config.model} is unavailable (HTTP 404).` : `${llmProviderLabel(config.provider)} request failed (HTTP ${res.status}).`, res.status);
  const data = (await res.json()) as {
    choices?: Array<{ message?: { content?: string } }>;
  };
  const text = data.choices?.[0]?.message?.content;
  if (!text) throw new LlmError(`${llmProviderLabel(config.provider)} returned an empty response.`);
  return text;
}

/**
 * One structured-JSON chat call, zod-validated, with timeout and one retry.
 * Throws LlmError when no key is configured — callers decide the fallback.
 */
export async function chatJson<T>(
  schema: z.ZodType<T>,
  options: ChatJsonOptions,
): Promise<{ value: T; provider: LlmProvider; model: string }> {
  let config = options.config ?? getLlmConfig(options.env); if (config?.provider==="groq") config={...config,model:normalizeGroqModel(config.model)};
  if (!config) {
    throw new LlmError("No LLM API key configured (GROQ_API_KEY / GEMINI_API_KEY / OPENAI_API_KEY).");
  }
  const fetchImpl = options.fetchImpl ?? fetch;
  const timeoutMs = options.timeoutMs ?? 20_000;
  let lastError: unknown;

  for (let attempt = 0; attempt < 2; attempt++) {
    const controller = new AbortController();
    const timer = setTimeout(() => controller.abort(), timeoutMs);
    try {
      const text =
        config.provider === "gemini"
          ? await callGemini(config, options.system, options.user, controller.signal, fetchImpl)
          : await callOpenAiCompatible(config, options.system, options.user, controller.signal, fetchImpl);
      const parsed = schema.safeParse(extractJson(text));
      if (!parsed.success) {
        throw new LlmError(`LLM JSON did not match the expected shape: ${parsed.error.message}`);
      }
      return { value: parsed.data, provider: config.provider, model: config.model };
    } catch (err) {
      lastError = err;
      if (attempt === 0 && config.provider === "groq" && err instanceof LlmError && err.status === 404 && config.model !== "openai/gpt-oss-20b") {
        config = { ...config, model: "openai/gpt-oss-20b" };
        continue;
      }
      if (attempt === 0) await new Promise((r) => setTimeout(r, 400));
    } finally {
      clearTimeout(timer);
    }
  }
  throw lastError instanceof LlmError
    ? lastError
    : new LlmError("LLM request failed after one retry.");
}

export async function chatText(options: { system: string; user: string; timeoutMs?: number; fetchImpl?: typeof fetch; env?: Env }): Promise<{ text: string; provider: LlmProvider; model: string }> {
  const schema = z.object({ reply: z.string().min(1).max(6000) });
  const r = await chatJson(schema, { ...options, system: options.system + "\nReply as JSON only: {\"reply\":\"...\"}. Never claim you sent, bought, paid or committed anything; those need explicit owner approval." });
  return { text: r.value.reply, provider: r.provider, model: r.model };
}
