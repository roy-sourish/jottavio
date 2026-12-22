import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { generateBlocks } from "./AIService.js";
import { LLMError, type LLMErrorKind } from "./llm/LLMError.js";
import type { LLMProvider } from "./llm/LLMProvider.js";

const GOOD = '[{"type":"paragraph","content":"hi"}]';

const generate = vi.fn<LLMProvider["generate"]>();
const provider: LLMProvider = { generate };

// Never answers, but obeys the signal like a real provider must
const hang: LLMProvider["generate"] = (_prompt, { signal }) =>
  new Promise((_resolve, reject) => {
    signal?.addEventListener("abort", () =>
      reject(new LLMError("timeout", "too slow")),
    );
  });

// Real but tiny limits: fake timers don't control AbortSignal.timeout
describe("generateBlocks time limits", () => {
  // Braces matter: Vitest would call a returned mock as cleanup
  beforeEach(() => {
    generate.mockReset();
  });

  it("gives up on an attempt that never ends, and tries again", async () => {
    generate.mockImplementationOnce(hang).mockResolvedValueOnce(GOOD);
    const limits = { attemptMs: 20, totalMs: 5000 };
    await expect(generateBlocks("cats", provider, limits)).resolves.toHaveLength(1);
    expect(generate).toHaveBeenCalledTimes(2);
  });

  it("stops at the total limit, even in the middle of an attempt", async () => {
    generate.mockImplementation(hang);
    const start = Date.now();
    await expect(
      generateBlocks("cats", provider, { attemptMs: 5000, totalMs: 50 }),
    ).rejects.toMatchObject({ kind: "timeout" });
    expect(Date.now() - start).toBeLessThan(1000);
    expect(generate).toHaveBeenCalledTimes(1);
  });

  it("doesn't wait for a retry that has no time left", async () => {
    generate.mockRejectedValue(new LLMError("temporary", "nope"));
    const start = Date.now();
    // The first wait is 500 ms, more than the 100 ms allowed in total
    await expect(
      generateBlocks("cats", provider, { attemptMs: 100, totalMs: 100 }),
    ).rejects.toMatchObject({ kind: "temporary" });
    expect(Date.now() - start).toBeLessThan(400);
    expect(generate).toHaveBeenCalledTimes(1);
  });
});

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
