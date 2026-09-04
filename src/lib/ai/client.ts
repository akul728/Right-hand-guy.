import "server-only";

/**
 * Provider-agnostic AI client.
 *
 * Set these in the environment to switch it on (any OpenAI-compatible endpoint
 * works — OpenAI, Groq, Together, OpenRouter, a local llama.cpp server):
 *
 *   AI_API_KEY   = sk-...            (required to enable AI)
 *   AI_BASE_URL  = https://api.openai.com/v1   (default)
 *   AI_MODEL     = gpt-4o-mini       (default)
 *
 * When the key is absent the app never pretends: callers fall back to the
 * offline explainer and the UI labels the answer as generated locally.
 */

export type ChatMessage = { role: "system" | "user" | "assistant"; content: string };

export type AiResult =
  | { ok: true; content: string; model: string }
  | { ok: false; error: string; reason: "unconfigured" | "failed" };

const DEFAULT_BASE_URL = "https://api.openai.com/v1";
const DEFAULT_MODEL = "gpt-4o-mini";

export function isAiConfigured(): boolean {
  return Boolean(process.env.AI_API_KEY);
}

export function aiModelName(): string {
  return process.env.AI_MODEL || DEFAULT_MODEL;
}

export async function chatCompletion(
  messages: ChatMessage[],
  options: { maxTokens?: number; temperature?: number; timeoutMs?: number } = {},
): Promise<AiResult> {
  const apiKey = process.env.AI_API_KEY;
  if (!apiKey) return { ok: false, error: "AI is not configured on this deployment.", reason: "unconfigured" };

  const baseUrl = (process.env.AI_BASE_URL || DEFAULT_BASE_URL).replace(/\/$/, "");
  const model = aiModelName();
  const controller = new AbortController();
  const timeout = setTimeout(() => controller.abort(), options.timeoutMs ?? 30_000);

  try {
    const response = await fetch(`${baseUrl}/chat/completions`, {
      method: "POST",
      headers: {
        "Content-Type": "application/json",
        Authorization: `Bearer ${apiKey}`,
      },
      body: JSON.stringify({
        model,
        messages,
        temperature: options.temperature ?? 0.3,
        max_tokens: options.maxTokens ?? 700,
      }),
      signal: controller.signal,
    });

    if (!response.ok) {
      const text = await response.text().catch(() => "");
      return {
        ok: false,
        reason: "failed",
        error: `The AI provider returned ${response.status}. ${text.slice(0, 200)}`.trim(),
      };
    }

    const data = (await response.json()) as {
      choices?: { message?: { content?: string } }[];
    };
    const content = data.choices?.[0]?.message?.content?.trim();
    if (!content) return { ok: false, reason: "failed", error: "The AI provider returned an empty response." };

    return { ok: true, content, model };
  } catch (error) {
    const message = error instanceof Error ? error.message : "Unknown error";
    return { ok: false, reason: "failed", error: `Could not reach the AI provider: ${message}` };
  } finally {
    clearTimeout(timeout);
  }
}

export const TUTOR_SYSTEM_PROMPT = `You are a JEE (Joint Entrance Examination) tutor for Indian students preparing for JEE Main and Advanced.

Rules:
- Explain concepts step by step, in plain English, with the reasoning visible.
- Use standard JEE notation. Write formulas on their own line in plain text (no LaTeX delimiters).
- Keep answers under 350 words unless the student asks for more depth.
- If a question is ambiguous, state the assumption you are making.
- Never claim a question is from a real past paper unless the student tells you it is.
- If you are not sure, say so plainly instead of inventing a result.`;
