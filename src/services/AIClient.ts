import type { ProviderName } from "../../shared/providers";
import type { BlockIntent } from "../../shared/types";

/**
 * Asks our own /api/generate route for blocks.
 *
 * Every error thrown here ends up in a toast, so every message must make sense
 * to a user. Our route always replies with JSON, but it isn't the only thing that
 * can answer: on a timeout or a bad URL the hosting platform sends its own page.
 */
export async function generateBlocks(
  prompt: string,
  provider: ProviderName,
): Promise<BlockIntent[]> {
  let response: Response;
  try {
    response = await fetch("/api/generate", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ prompt, provider }),
    });
  } catch (error) {
    // fetch only rejects when no response arrived at all (offline, DNS, ...)
    throw new Error(
      "Couldn't reach the AI service. Check your connection and try again.",
      { cause: error },
    );
  }

  const data = await readJsonObject(response);

  if (!response.ok) {
    throw new Error(
      typeof data.error === "string"
        ? data.error
        : `The AI service failed (${response.status}). Please try again.`,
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
