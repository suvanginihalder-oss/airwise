import { z } from "zod";
export { generateDeterministicPlanFallback } from "./fallbackPlan.js";

interface GeminiResponse {
  candidates?: Array<{
    content?: {
      parts?: Array<{
        text?: string;
      }>;
    };
  }>;
}

const REQUEST_TIMEOUT_MS = 20000;
const DEFAULT_MODEL = "gemini-3.5-flash";
const DEFAULT_FALLBACK_MODELS = "gemini-3.5-flash-lite,gemini-3.1-flash-lite";
const RETRYABLE_STATUSES = new Set([404, 429, 500, 503]);

class FatalGeminiError extends Error {}

function stripJsonFences(text: string): string {
  const trimmed = text.trim();
  if (trimmed.startsWith("```")) {
    return trimmed
      .replace(/^```(?:json)?\s*/i, "")
      .replace(/\s*```$/, "")
      .trim();
  }
  return trimmed;
}

/**
 * Calls the Gemini REST API and validates the JSON reply with Zod.
 * Tries the primary model first, then each fallback model when a model is out of quota,
 * retired or overloaded.
 */
export async function callGeminiJson<T>(
  systemPrompt: string,
  userPrompt: string,
  schema: z.ZodType<T, z.ZodTypeDef, unknown>,
  outputExample?: string,
): Promise<{ data: T; modelUsed: string; fallbackUsed: boolean }> {
  const apiKey = process.env.GEMINI_API_KEY?.trim();
  if (!apiKey) {
    throw new Error("GEMINI_API_KEY environment variable is not set");
  }

  const primaryModel = process.env.GEMINI_MODEL?.trim() || DEFAULT_MODEL;
  const fallbackModels = (
    process.env.GEMINI_FALLBACK_MODELS || DEFAULT_FALLBACK_MODELS
  )
    .split(",")
    .map((name) => name.trim())
    .filter((name) => name.length > 0);

  const candidateModels = Array.from(new Set([primaryModel, ...fallbackModels]));

  const promptText = outputExample
    ? `${userPrompt}\n\nReturn ONLY a JSON object shaped exactly like this example, replacing the placeholder values:\n${outputExample}`
    : userPrompt;

  const requestBody = {
    systemInstruction: { parts: [{ text: systemPrompt }] },
    contents: [{ role: "user", parts: [{ text: promptText }] }],
    generationConfig: {
      temperature: 0.2,
      topK: 40,
      topP: 0.95,
      responseMimeType: "application/json",
    },
  };

  let lastError: Error | null = null;

  for (let i = 0; i < candidateModels.length; i++) {
    const model = candidateModels[i];
    const controller = new AbortController();
    const timeoutId = setTimeout(() => controller.abort(), REQUEST_TIMEOUT_MS);

    try {
      const baseUrl = `https://generativelanguage.googleapis.com/v1beta/models/${model}:generateContent`;
      let response = await fetch(baseUrl, {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
          "x-goog-api-key": apiKey,
        },
        body: JSON.stringify(requestBody),
        signal: controller.signal,
      });

      if (response.status === 401 && apiKey.startsWith("AQ.")) {
        response = await fetch(`${baseUrl}?key=${encodeURIComponent(apiKey)}`, {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify(requestBody),
          signal: controller.signal,
        });
      }

      if (!response.ok) {
        const errorText = await response.text();
        const status = response.status;
        console.warn(
          `Gemini API error on model ${model} (status ${status}): ${errorText.slice(0, 200)}`,
        );

        if (RETRYABLE_STATUSES.has(status)) {
          lastError = new Error(`Model ${model} returned status ${status}`);
          continue;
        }
        throw new FatalGeminiError(
          `Gemini API error (status ${status}): ${errorText.slice(0, 200)}`,
        );
      }

      const resJson: GeminiResponse = await response.json();
      const rawText = resJson.candidates?.[0]?.content?.parts?.[0]?.text;
      if (!rawText) {
        throw new Error("Empty response received from Gemini");
      }

      const validated = schema.parse(JSON.parse(stripJsonFences(rawText)));
      return { data: validated, modelUsed: model, fallbackUsed: i > 0 };
    } catch (err: unknown) {
      if (err instanceof FatalGeminiError) throw err;
      const msg = err instanceof Error ? err.message : String(err);
      console.warn(`Error invoking model ${model}: ${msg}`);
      lastError = err instanceof Error ? err : new Error(msg);
    } finally {
      clearTimeout(timeoutId);
    }
  }

  throw lastError || new Error("All Gemini models failed");
}