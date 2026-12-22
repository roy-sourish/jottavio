import type { BlockIntent, BlockType } from "../../shared/types.js";

const VALID_TYPES: BlockType[] = [
  "paragraph",
  "heading_1",
  "heading_2",
  "heading_3",
  "code",
  "todo",
  "quote",
  "divider",
];

/** Also used by the schema and the prompt in AIService.ts, so all three agree. */
export const MAX_BLOCKS = 50;
// Far longer than any real note block: this only stops a runaway reply
const MAX_CONTENT_LENGTH = 10_000;

// Markdown export writes the language into a code fence's first line, so a line
// break or backtick here would break the exported file.
const LANGUAGE_PATTERN = /^[a-z0-9+#.-]{1,20}$/;

// Optional detail: a bad language is left out, not a reason to reject the batch
function readLanguage(value: unknown): string | undefined {
  if (typeof value !== "string") return undefined;
  const language = value.trim().toLowerCase();
  return LANGUAGE_PATTERN.test(language) ? language : undefined;
}

export function validateBlocks(data: unknown): BlockIntent[] {
  if (!Array.isArray(data)) {
    throw new Error(`Expected an array of blocks, got ${typeof data}`);
  }
  if (data.length > MAX_BLOCKS) {
    throw new Error(`Expected at most ${MAX_BLOCKS} blocks, got ${data.length}`);
  }
  const blocks: BlockIntent[] = [];

  for (const item of data) {
    if (item === null || typeof item !== "object") {
      throw new Error(
        `Expected a block object, got ${item === null ? "null" : typeof item}`,
      );
    }
    const candidate = item as Record<string, unknown>;

    if (
      typeof candidate.type !== "string" ||
      !VALID_TYPES.includes(candidate.type as BlockType)
    ) {
      throw new Error(`Invalid block type: ${String(candidate.type)}`);
    }

    if (typeof candidate.content !== "string") {
      throw new Error(
        `Block content must be a string, got ${typeof candidate.content}`,
      );
    }

    if (candidate.content.length > MAX_CONTENT_LENGTH) {
      throw new Error(
        `Block content is too long: ${candidate.content.length} characters`,
      );
    }

    const type = candidate.type as BlockType;
    const language =
      type === "code" ? readLanguage(candidate.language) : undefined;
    blocks.push({
      type,
      // A divider can't show text, so drop it rather than pay for a retry
      content: type === "divider" ? "" : candidate.content,
      ...(language && { properties: { language } }),
    });
  }

  if (blocks.length === 0) {
    throw new Error("Response contained no valid blocks");
  }

  return blocks;
}
