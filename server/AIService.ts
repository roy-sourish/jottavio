import type { BlockIntent } from "../shared/types.js";
import { MAX_BLOCKS, validateBlocks } from "./llm/blockValidator.js";
import { LLMError } from "./llm/LLMError.js";
import type { LLMProvider } from "./llm/LLMProvider.js";

export const BLOCK_ARRAY_SCHEMA = {
  type: "array",
  maxItems: MAX_BLOCKS,
  items: {
    type: "object",
    properties: {
      type: {
        type: "string",
        enum: [
          "paragraph",
          "heading_1",
          "heading_2",
          "heading_3",
          "code",
          "quote",
          "todo",
          "divider",
        ],
      },
      content: { type: "string" },
      // Code blocks only. Optional, so a missing one never fails the batch
      language: { type: "string" },
    },
    required: ["type", "content"],
  },
};

export const SYSTEM_PROMPT = `You are a content generator for Jottavio, a block-based note-taking app. Given a topic or request from the user create a well-structured set of blocks that a person would actually want in their notes.
 Each block has a "type" and "content". Use the block types purposefully:
 - heading_1, heading_2, heading_3: section titles and subheadings, to give the notes structure and hierarchy.
 - paragraph: explanation and prose.
 - code: source code or commands. Put only the code in content, and its lowercase name in "language", such as javascript, python or bash. Leave "language" out for formulas and plain text.
 - quote: a notable line, definition, or highlighted takeaway.
 - todo: an actionable item, when the topic calls for steps or tasks. 
 - divider an optional visual break between major sections.

 Guidelines:
 - Return between 3 and ${MAX_BLOCKS} blocks.
 - Choose the block types and their order yourself, based on what best fits the topic. The user will describe a subject, not the name of the block types.
 - Give proper suitable answers based on the subject given by the user.
 - Use code blocks for formulas and equations.
 - Lead with a heading when it helps orient the reader. 
 - Keep each block's content focused and concise.
 - For a divider, leave content as empty string.`;

const MAX_ATTEMPTS = 3;

// Each limit must be shorter than the one around it, so the innermost fires
// first and gives the clearest error: attempt < total < browser (AIClient.ts)
// < Vercel function (vercel.json).
const DEFAULT_LIMITS = { attemptMs: 20_000, totalMs: 30_000 };

const sleep = (ms: number) => new Promise((resolve) => setTimeout(resolve, ms));

// Anything that isn't an LLMError is probably our own bug: retrying won't help
const canRetry = (error: unknown): boolean =>
  error instanceof LLMError &&
  (error.kind === "temporary" || error.kind === "timeout");

function parseBlocks(result: string): BlockIntent[] {
  try {
    return validateBlocks(JSON.parse(result));
  } catch (error) {
    // The model answers differently each time, so the next reply may be fine
    throw new LLMError("temporary", "The model's reply wasn't usable", {
      cause: error,
    });
  }
}

export async function generateBlocks(
  prompt: string,
  provider: LLMProvider,
  limits = DEFAULT_LIMITS,
): Promise<BlockIntent[]> {
  const deadline = Date.now() + limits.totalMs;
  const totalSignal = AbortSignal.timeout(limits.totalMs);
  let lastError: unknown;

  for (let attempt = 1; attempt <= MAX_ATTEMPTS; attempt++) {
    try {
      const result = await provider.generate(prompt, {
        system: SYSTEM_PROMPT,
        jsonSchema: BLOCK_ARRAY_SCHEMA,
        signal: AbortSignal.any([
          totalSignal,
          AbortSignal.timeout(limits.attemptMs),
        ]),
      });

      return parseBlocks(result);
    } catch (error) {
      if (!canRetry(error)) throw error;
      lastError = error;
      const wait = attempt * 500;
      // Don't make the user wait for a retry that has no time left to run
      if (attempt === MAX_ATTEMPTS || Date.now() + wait >= deadline) break;
      await sleep(wait);
    }
  }

  throw lastError;
}
