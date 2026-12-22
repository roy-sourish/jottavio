import { isPromptTooLong, PROMPT_TOO_LONG_MESSAGE } from "../../shared/prompt";
import type { ProviderName } from "../../shared/providers";
import type { BlockIntent } from "../../shared/types";

// Longer than the server's own limit (30 s in server/AIService.ts), so the server
// normally answers first with the real reason. This only catches a server that
// never answers.
const TIMEOUT_MS = 35_000;
const TIMEOUT_MESSAGE = "The AI took too long to answer. Please try again.";
const TOO_MANY_MESSAGE =
  "Too many AI requests. Please wait a few minutes and try again.";

/**
 * Asks our own /api/generate route for blocks.
 *
 * Every error thrown here ends up in a toast, so every message must make sense
 * to a user. Our route always replies with JSON, but it isn't the only thing that
 * can answer: on a timeout, a bad URL or too many requests the hosting platform
 * sends its own page.
 */
export async function generateBlocks(
  prompt: string,
  provider: ProviderName,
): Promise<BlockIntent[]> {
  // Checked before anything is sent: it may be a private note pasted by mistake
  if (isPromptTooLong(prompt)) throw new Error(PROMPT_TOO_LONG_MESSAGE);

  const signal = AbortSignal.timeout(TIMEOUT_MS);
  let response: Response;
  try {
    response = await fetch("/api/generate", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ prompt, provider }),
      signal,
    });
  } catch (error) {
    if (signal.aborted) throw new Error(TIMEOUT_MESSAGE, { cause: error });
    // Otherwise no response arrived at all (offline, DNS, ...)
    throw new Error(
      "Couldn't reach the AI service. Check your connection and try again.",
      { cause: error },
    );
  }

  const data = await readJsonObject(response);
  // The body can stall too, after the headers have arrived
  if (signal.aborted && !("blocks" in data)) throw new Error(TIMEOUT_MESSAGE);

  if (!response.ok) {
    if (typeof data.error === "string") throw new Error(data.error);
    // Our route always explains its own 429 (Gemini's limit), so this one came
    // from the rate limit in Vercel's firewall, which answers before our code.
    if (response.status === 429) throw new Error(TOO_MANY_MESSAGE);
    throw new Error(
      `The AI service failed (${response.status}). Please try again.`,
    );
  }

  if (!Array.isArray(data.blocks)) {
    throw new Error(
      "The AI service sent an unexpected response. Please try again.",
    );
  }

  // The server already validated each block (server/llm/blockValidator.ts)
  return data.blocks as BlockIntent[];
}

/**
 * Parses the body, or returns {} if it isn't a JSON object. Not a hidden
 * failure: the caller throws whenever the field it needs is missing.
 *
 * We try to parse instead of checking Content-Type, because the header can be
 * right while the body is empty or cut off.
 */
async function readJsonObject(
  response: Response,
): Promise<Record<string, unknown>> {
  try {
    const body: unknown = await response.json();
    return typeof body === "object" && body !== null
      ? (body as Record<string, unknown>)
      : {};
  } catch {
    return {};
  }
}
