import { describe, expect, it } from "vitest";
import type { BlockType } from "../types";
import { getEnterAction, typeAfterSplit } from "./enterKey";

describe("getEnterAction", () => {
  it("leaves the list from an empty to-do", () => {
    expect(getEnterAction({ type: "todo", content: "" }, false)).toBe(
      "to-paragraph",
    );
  });

  // "/ai ..." is here because in code it is just text, never a prompt to send
  it.each(["", "const a = 1;", "/ai a topic"])(
    "stays inside code containing %j, and leaves it with Ctrl",
    (content) => {
      expect(getEnterAction({ type: "code", content }, false)).toBe("newline");
      expect(getEnterAction({ type: "code", content }, true)).toBe("exit");
    },
  );

  it.each<[BlockType, string]>([
    ["todo", "buy milk"],
    ["todo", " "], // a space is text: never throw away what was typed
    ["paragraph", ""],
    ["paragraph", "hello"],
    ["heading_1", ""],
    ["quote", ""],
  ])("splits a %s containing %j, with or without Ctrl", (type, content) => {
    expect(getEnterAction({ type, content }, false)).toBe("split");
    expect(getEnterAction({ type, content }, true)).toBe("split");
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
    "code",
  ])("goes back to a paragraph after a %s", (type) => {
    expect(typeAfterSplit(type)).toBe("paragraph");
  });
});
