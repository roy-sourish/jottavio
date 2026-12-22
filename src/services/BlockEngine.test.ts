import { describe, expect, it } from "vitest";
import type { BlockProperties, BlockType } from "../types";
import { createBlock, defaultPropertiesFor } from "./BlockEngine";

// A Record, so a new block type doesn't compile until its row is added
const DEFAULTS: Record<BlockType, BlockProperties | undefined> = {
  paragraph: undefined,
  heading_1: undefined,
  heading_2: undefined,
  heading_3: undefined,
  quote: undefined,
  divider: undefined,
  todo: { checked: false },
  code: { language: "plaintext" },
};
const TYPES = Object.entries(DEFAULTS) as [BlockType, (typeof DEFAULTS)[BlockType]][];

describe("createBlock", () => {
  it.each(TYPES)("%s starts empty, with its default properties", (type, defaults) => {
    expect(defaultPropertiesFor(type)).toEqual(defaults);
    expect(createBlock(type)).toMatchObject({
      type,
      content: "",
      properties: defaults,
    });
  });

  it.each<[string, BlockType, BlockProperties, BlockProperties]>([
    ["given properties win over the defaults", "code", { language: "ts" }, { language: "ts" }],
    ["defaults that weren't given stay", "todo", { aiGenerated: true }, { checked: false, aiGenerated: true }],
    ["a type without defaults keeps what it's given", "paragraph", { aiGenerated: true }, { aiGenerated: true }],
  ])("%s", (_name, type, given, expected) => {
    expect(createBlock(type, "x", given).properties).toEqual(expected);
  });

  it("must NOT keep text or properties on a divider", () => {
    const divider = createBlock("divider", "text", { aiGenerated: true });
    expect(divider.content).toBe("");
    expect(divider.properties).toBeUndefined();
  });

  it("gives every block its own id", () => {
    expect(createBlock("paragraph").id).not.toBe(createBlock("paragraph").id);
  });
});
