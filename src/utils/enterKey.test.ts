import { describe, expect, it } from "vitest";
import type { BlockType } from "../types";
import { getEnterAction, typeAfterSplit } from "./enterKey";

describe("getEnterAction", () => {
  it("leaves the list from an empty to-do", () => {
    expect(getEnterAction({ type: "todo", content: "" })).toBe("to-paragraph");
  });

  it.each<[BlockType, string]>([
    ["todo", "buy milk"],
    ["todo", " "], // a space is text: never throw away what was typed
    ["paragraph", ""],
    ["paragraph", "hello"],
    ["heading_1", ""],
    ["quote", ""],
  ])("splits a %s containing %j", (type, content) => {
    expect(getEnterAction({ type, content })).toBe("split");
  });
});

describe("typeAfterSplit", () => {
  it("continues a to-do list", () => {
    expect(typeAfterSplit("todo")).toBe("todo");
  });

  it.each<BlockType>([
    "paragraph",
    "heading_1",
    "heading_2",
    "heading_3",
    "quote",
  ])("goes back to a paragraph after a %s", (type) => {
    expect(typeAfterSplit(type)).toBe("paragraph");
  });
});
