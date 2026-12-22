import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { MAX_PROMPT_LENGTH } from "../../shared/prompt";
import { generateBlocks } from "./AIClient";

const fetchMock = vi.fn<typeof fetch>();
const call = () => generateBlocks("cats", "gemini");

const html = (status: number) =>
  new Response("<!doctype html><h1>Oops</h1>", {
    status,
    headers: { "Content-Type": "text/html" },
  });

describe("generateBlocks (browser client)", () => {
  beforeEach(() => {
    fetchMock.mockReset();
    vi.stubGlobal("fetch", fetchMock);
  });
  afterEach(() => vi.unstubAllGlobals());

  it("returns the blocks on success", async () => {
    const blocks = [{ type: "paragraph", content: "hi" }];
    fetchMock.mockResolvedValue(Response.json({ blocks }));
    await expect(call()).resolves.toEqual(blocks);
  });

  it("keeps the server's own error message", async () => {
    fetchMock.mockResolvedValue(
      Response.json({ error: "prompt is required" }, { status: 400 }),
    );
    await expect(call()).rejects.toThrow(/^prompt is required$/);
  });

  it("keeps our route's own 429 message: Gemini's limit isn't the firewall's", async () => {
    fetchMock.mockResolvedValue(
      Response.json({ error: "The AI has reached its usage limit." }, { status: 429 }),
    );
    await expect(call()).rejects.toThrow(/^The AI has reached its usage limit\.$/);
  });

  // C1: a long prompt is probably a pasted note, so it must stay in the browser
  it("never sends a prompt that is too long", async () => {
    const tooLong = "x".repeat(MAX_PROMPT_LENGTH + 1);
    await expect(generateBlocks(tooLong, "gemini")).rejects.toThrow(
      "That prompt is too long for the AI. The limit is 2000 characters.",
    );
    expect(fetchMock).not.toHaveBeenCalled();
  });

  it("sends a prompt of exactly the limit", async () => {
    fetchMock.mockResolvedValue(Response.json({ blocks: [] }));
    await generateBlocks("x".repeat(MAX_PROMPT_LENGTH), "gemini");
    expect(fetchMock).toHaveBeenCalledTimes(1);
  });

  // M2: none of these bodies is our { error } shape, so the user must get a
  // readable message, never a JSON parser's or a TypeError's.
  it.each<[string, () => Response, string]>([
    ["HTML 504", () => html(504), "The AI service failed (504). Please try again."],
    ["HTML 404", () => html(404), "The AI service failed (404). Please try again."],
    ["empty 500", () => new Response(null, { status: 500 }), "The AI service failed (500). Please try again."],
    ["JSON null 502", () => Response.json(null, { status: 502 }), "The AI service failed (502). Please try again."],
    ["non-string error 502", () => Response.json({ error: { code: 1 } }, { status: 502 }), "The AI service failed (502). Please try again."],
    // C1: the firewall answers instead of our route, in a format we don't control
    ["HTML 429", () => html(429), "Too many AI requests. Please wait a few minutes and try again."],
    ["empty 429", () => new Response(null, { status: 429 }), "Too many AI requests. Please wait a few minutes and try again."],
    ["non-string error 429", () => Response.json({ error: { code: "429" } }, { status: 429 }), "Too many AI requests. Please wait a few minutes and try again."],
    ["HTML 200", () => html(200), "The AI service sent an unexpected response. Please try again."],
    ["200 without blocks", () => Response.json({}), "The AI service sent an unexpected response. Please try again."],
  ])("%s → readable message", async (_name, response, message) => {
    fetchMock.mockResolvedValue(response());
    await expect(call()).rejects.toThrow(message);
  });

  it.each<[string, () => Promise<Response>]>([
    ["no answer", () => Promise.reject(new DOMException("", "TimeoutError"))],
    ["a body that stalls", async () => new Response(new ReadableStream({ start: (c) => c.error(new DOMException("", "TimeoutError")) }))],
  ])("%s when time is up → says it was slow, not offline", async (_name, respond) => {
    const timeout = vi
      .spyOn(AbortSignal, "timeout")
      .mockReturnValue(AbortSignal.abort());
    fetchMock.mockImplementation(respond);
    await expect(call()).rejects.toThrow(
      "The AI took too long to answer. Please try again.",
    );
    timeout.mockRestore();
  });

  it("explains a network failure", async () => {
    fetchMock.mockRejectedValue(new TypeError("Failed to fetch"));
    await expect(call()).rejects.toThrow(
      "Couldn't reach the AI service. Check your connection and try again.",
    );
  });
});
