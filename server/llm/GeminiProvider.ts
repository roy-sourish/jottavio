import { LLMError, type LLMErrorKind } from "./LLMError.js";
import type { GenerateOptions, LLMProvider } from "./LLMProvider.js";

interface GeminiResponse {
  candidates?: {
    content?: {
      parts?: { text?: string }[];
    };
  }[];
  modelVersion?: string;
  promptFeedback?: { blockReason?: string };
}

const GEMINI_MODEL = "gemini-3.5-flash-lite";
const GEMINI_URL = `https://generativelanguage.googleapis.com/v1beta/models/${GEMINI_MODEL}:generateContent`;

const kindForStatus = (status: number): LLMErrorKind => {
  if (status === 429) return "rate-limited";
  if (status === 408 || status >= 500) return "temporary";
  return "permanent";
};

export class GeminiProvider implements LLMProvider {
  private readonly apiKey: string;

  constructor(apiKey: string) {
    this.apiKey = apiKey;
  }

  async generate(prompt: string, options: GenerateOptions): Promise<string> {
    const requestBody: Record<string, unknown> = {
      contents: [{ parts: [{ text: prompt }] }],
    };

    if (options.system) {
      requestBody.systemInstruction = { parts: [{ text: options.system }] };
    }
    if (options.jsonSchema) {
      requestBody.generationConfig = {
        responseMimeType: "application/json",
        responseSchema: options.jsonSchema,
      };
    }
    const data = await this.send(requestBody, options.signal);

    // Google reroutes retired models to a replacement instead of failing.
    // Compare exactly: "gemini-3.5-flash" is a prefix of "gemini-3.5-flash-lite".
    if (data.modelVersion !== GEMINI_MODEL) {
      console.warn(
        `Gemini model mismatch: asked for ${GEMINI_MODEL}, got ${data.modelVersion}`,
      );
    }

    const text = data.candidates?.[0]?.content?.parts?.[0]?.text;

    if (text === undefined) {
      // A blocked prompt is blocked every time, so don't ask again
      throw new LLMError(
        data.promptFeedback?.blockReason ? "permanent" : "temporary",
        `Gemini returned no text. Raw response: ${JSON.stringify(data)}`,
      );
    }

    return text;
  }

  private async send(
    requestBody: object,
    signal?: AbortSignal,
  ): Promise<GeminiResponse> {
    try {
      const response = await fetch(GEMINI_URL, {
        method: "POST",
        headers: {
          "x-goog-api-key": this.apiKey,
          "Content-Type": "application/json",
        },
        body: JSON.stringify(requestBody),
        signal,
      });
      if (!response.ok) {
        const errorBody = await response.text();
        throw new LLMError(
          kindForStatus(response.status),
          `Gemini request failed (${response.status}): ${errorBody}`,
        );
      }
      return (await response.json()) as GeminiResponse;
    } catch (error) {
      if (error instanceof LLMError) throw error;
      // The signal also covers reading the body, which can stall halfway
      if (signal?.aborted) {
        throw new LLMError("timeout", "Gemini took too long to answer", {
          cause: error,
        });
      }
      // No response, or one that broke off partway
      throw new LLMError("temporary", "Couldn't get a reply from Gemini", {
        cause: error,
      });
    }
  }
}
