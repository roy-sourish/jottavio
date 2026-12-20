import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { generateBlocks } from "./AIService";
import { LLMError, type LLMErrorKind } from "./llm/LLMError";
import type { LLMProvider } from "./llm/LLMProvider";

const GOOD = '[{"type":"paragraph","content":"hi"}]';

const generate = vi.fn<LLMProvider["generate"]>();
const provider: LLMProvider = { generate };

describe("generateBlocks retries", () => {
  // Fake timers skip the waits between attempts
  beforeEach(() => {
    generate.mockReset();
    vi.useFakeTimers();
  });
  afterEach(() => vi.useRealTimers());

  const run = async () => {
    const result = generateBlocks("cats", provider).then(
      (blocks) => ({ blocks, error: null }),
      (error: unknown) => ({ blocks: null, error }),
    );
    await vi.runAllTimersAsync();
    return result;
  };

  it.each<[LLMErrorKind, number]>([
    ["temporary", 3],
    ["timeout", 3],
    ["rate-limited", 1],
    ["permanent", 1],
  ])("%s → tried %i time(s), then passed on", async (kind, attempts) => {
    const error = new LLMError(kind, "nope");
    generate.mockRejectedValue(error);
    expect((await run()).error).toBe(error);
    expect(generate).toHaveBeenCalledTimes(attempts);
  });

  it("doesn't retry an unknown error: it's probably our own bug", async () => {
    generate.mockRejectedValue(new TypeError("x is not a function"));
    expect((await run()).error).toBeInstanceOf(TypeError);
    expect(generate).toHaveBeenCalledTimes(1);
  });

  it.each([
    ["broken JSON", '[{"type":'],
    ["an unknown block type", '[{"type":"table","content":"x"}]'],
  ])("recovers when a retry fixes %s", async (_name, bad) => {
    generate.mockResolvedValueOnce(bad).mockResolvedValueOnce(GOOD);
    expect((await run()).blocks).toEqual([{ type: "paragraph", content: "hi" }]);
    expect(generate).toHaveBeenCalledTimes(2);
  });
});
