import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { GeminiProvider } from "./GeminiProvider.js";

const fetchMock = vi.fn<typeof fetch>();

const reply = (modelVersion?: string) =>
  Response.json({
    candidates: [{ content: { parts: [{ text: "[]" }] } }],
    modelVersion,
  });

describe("GeminiProvider model check", () => {
  beforeEach(() => {
    fetchMock.mockReset();
    vi.stubGlobal("fetch", fetchMock);
    vi.spyOn(console, "warn").mockImplementation(() => {});
  });
  afterEach(() => {
    vi.unstubAllGlobals();
    vi.restoreAllMocks();
  });

  it.each<[string, string | undefined, number]>([
    ["the model we asked for", "gemini-3.5-flash-lite", 0],
    ["another model", "gemini-4-flash-lite", 1],
    ["a name that only starts the same", "gemini-3.5-flash-lite-preview", 1],
    ["no model name", undefined, 1],
  ])("answered by %s → still returns the text", async (_name, version, warnings) => {
    fetchMock.mockResolvedValue(reply(version));
    const text = await new GeminiProvider("test-key").generate("cats", {});
    expect(text).toBe("[]");
    expect(console.warn).toHaveBeenCalledTimes(warnings);
  });
});

// Protects the retry loop: the wrong kind means hammering a provider that said
// no, or giving up on a failure that one more try would have fixed.
describe("GeminiProvider error kinds", () => {
  beforeEach(() => {
    fetchMock.mockReset();
    vi.stubGlobal("fetch", fetchMock);
    vi.spyOn(console, "warn").mockImplementation(() => {});
  });
  afterEach(() => {
    vi.unstubAllGlobals();
    vi.restoreAllMocks();
  });

  const generate = () => new GeminiProvider("test-key").generate("cats", {});

  it.each([
    [400, "permanent"],
    [401, "permanent"],
    [403, "permanent"],
    [404, "permanent"],
    [408, "temporary"],
    [429, "rate-limited"],
    [500, "temporary"],
    [503, "temporary"],
  ])("HTTP %i → %s", async (status, kind) => {
    fetchMock.mockResolvedValue(new Response("details", { status }));
    await expect(generate()).rejects.toMatchObject({ name: "LLMError", kind });
  });

  it.each<[string, () => Promise<Response>, string]>([
    ["no connection", () => Promise.reject(new TypeError("fetch failed")), "temporary"],
    ["a body that isn't JSON", async () => new Response("<html>"), "temporary"],
    ["no text", async () => Response.json({}), "temporary"],
    ["a blocked prompt", async () => Response.json({ promptFeedback: { blockReason: "SAFETY" } }), "permanent"],
  ])("%s → kind", async (_name, respond, kind) => {
    fetchMock.mockImplementation(respond);
    await expect(generate()).rejects.toMatchObject({ name: "LLMError", kind });
  });

  it.each<[string, () => Promise<Response>]>([
    ["no answer", () => Promise.reject(new DOMException("", "TimeoutError"))],
    ["a body that stalls", async () => new Response(new ReadableStream({ start: (c) => c.error(new DOMException("", "TimeoutError")) }))],
  ])("%s when time is up → timeout, not a network failure", async (_name, respond) => {
    fetchMock.mockImplementation(respond);
    const signal = AbortSignal.abort();
    await expect(
      new GeminiProvider("test-key").generate("cats", { signal }),
    ).rejects.toMatchObject({ kind: "timeout" });
    expect(fetchMock.mock.calls[0]?.[1]?.signal).toBe(signal);
  });
});
