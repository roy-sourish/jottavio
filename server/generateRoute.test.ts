import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { POST } from "../api/generate";
import { generateBlocks } from "./AIService";
import { LLMError } from "./llm/LLMError";

// Lives here, not next to the route: every file in api/ becomes a public URL.
vi.mock("./AIService", () => ({ generateBlocks: vi.fn() }));

const post = (body: string) =>
  POST(new Request("http://test/api/generate", { method: "POST", body }));
const VALID = JSON.stringify({ prompt: "cats", provider: "gemini" });

describe("POST /api/generate", () => {
  beforeEach(() => {
    vi.mocked(generateBlocks).mockReset();
    vi.stubEnv("GEMINI_API_KEY", "test-key");
    vi.spyOn(console, "error").mockImplementation(() => {});
  });
  afterEach(() => {
    vi.unstubAllEnvs();
    vi.restoreAllMocks();
  });

  it.each([
    ["not JSON", "{"],
    ["JSON null", "null"],
    ["no prompt", '{"provider":"gemini"}'],
    ["a blank prompt", '{"prompt":"  ","provider":"gemini"}'],
    ["an unknown provider", '{"prompt":"cats","provider":"other"}'],
  ])("400 for %s, without calling the AI", async (_name, body) => {
    expect((await post(body)).status).toBe(400);
    expect(generateBlocks).not.toHaveBeenCalled();
  });

  it("200 with the blocks", async () => {
    const blocks = [{ type: "paragraph" as const, content: "hi" }];
    vi.mocked(generateBlocks).mockResolvedValue(blocks);
    const response = await post(VALID);
    expect(response.status).toBe(200);
    expect(await response.json()).toEqual({ blocks });
  });

  it.each<[string, Error, number, string]>([
    ["rate-limited", new LLMError("rate-limited", "SECRET"), 429, "The AI has reached its usage limit. Please try again later."],
    ["timeout", new LLMError("timeout", "SECRET"), 504, "The AI took too long to answer. Please try again."],
    ["temporary", new LLMError("temporary", "SECRET"), 502, "Failed to generate blocks"],
    ["permanent", new LLMError("permanent", "SECRET"), 502, "Failed to generate blocks"],
    ["unknown", new Error("SECRET"), 502, "Failed to generate blocks"],
  ])("%s → its own status, never the real error", async (_name, error, status, message) => {
    vi.mocked(generateBlocks).mockRejectedValue(error);
    const response = await post(VALID);
    expect(response.status).toBe(status);
    expect(await response.json()).toEqual({ error: message });
  });
});
