import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { GeminiProvider } from "./GeminiProvider";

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
