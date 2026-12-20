import { describe, expect, it } from "vitest";
import { MAX_BLOCKS, validateBlocks } from "./blockValidator";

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

  it("empties a divider's text instead of rejecting it", () => {
    expect(validateBlocks([{ type: "divider", content: "---" }])).toEqual([
      { type: "divider", content: "" },
    ]);
  });
});
