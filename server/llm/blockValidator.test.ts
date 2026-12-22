import { describe, expect, it } from "vitest";
import { MAX_BLOCKS, validateBlocks } from "./blockValidator.js";

const block = (over: object = {}) => ({
  type: "paragraph",
  content: "hi",
  ...over,
});
const many = (count: number) => Array.from({ length: count }, () => block());

// The model's reply is untrusted input. One bad block rejects the whole batch,
// so the user never gets notes with a silent gap in them.
describe("validateBlocks", () => {
  it.each<[string, unknown]>([
    ["an object instead of an array", { blocks: [] }],
    ["null", null],
    ["an empty array", []],
    ["a null item", [block(), null]],
    ["a string item", ["hi"]],
    ["an unknown type", [block({ type: "table" })]],
    ["a missing type", [{ content: "hi" }]],
    ["content that isn't a string", [block({ content: 5 })]],
    ["one bad block among good ones", [block(), block({ type: "x" }), block()]],
    ["too many blocks", many(MAX_BLOCKS + 1)],
    ["a block that is too long", [block({ content: "x".repeat(10_001) })]],
  ])("rejects %s", (_name, data) => {
    expect(() => validateBlocks(data)).toThrow();
  });

  it("accepts exactly the limits", () => {
    expect(validateBlocks(many(MAX_BLOCKS))).toHaveLength(MAX_BLOCKS);
    const longest = "x".repeat(10_000);
    expect(validateBlocks([block({ content: longest })])[0]?.content).toBe(longest);
  });

  it("copies only known fields, so nothing unexpected gets through", () => {
    expect(validateBlocks([block({ id: "evil", createdAt: 1 })])).toEqual([
      { type: "paragraph", content: "hi" },
    ]);
  });

  it.each([
    ["javascript", "javascript"],
    [" JavaScript ", "javascript"],
    ["c++", "c++"],
    ["c#", "c#"],
    ["objective-c", "objective-c"],
  ])("keeps the code language %j as %j", (language, expected) => {
    const [code] = validateBlocks([block({ type: "code", language })]);
    expect(code?.properties).toEqual({ language: expected });
  });

  // These would break the fence line in a Markdown export
  it.each([
    ["a line break", "js\nalert(1)"],
    ["backticks", "```"],
    ["spaces", "plain text"],
    ["nothing", ""],
    ["a very long name", "x".repeat(21)],
    ["a number", 5],
    ["null", null],
  ])("leaves out a language with %s, but keeps the block", (_name, language) => {
    expect(validateBlocks([block({ type: "code", language })])).toEqual([
      { type: "code", content: "hi" },
    ]);
  });

  it("ignores a language on anything but code", () => {
    const [paragraph] = validateBlocks([block({ language: "javascript" })]);
    expect(paragraph).not.toHaveProperty("properties");
  });

  it("empties a divider's text instead of rejecting it", () => {
    expect(validateBlocks([{ type: "divider", content: "---" }])).toEqual([
      { type: "divider", content: "" },
    ]);
  });
});
