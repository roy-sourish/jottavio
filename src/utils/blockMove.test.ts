import { describe, expect, it } from "vitest";
import { createBlock } from "../services/BlockEngine";
import { getMoveTarget, readMoveKey } from "./blockMove";

const a = createBlock("paragraph");
const b = createBlock("divider");
const c = createBlock("todo");

describe("getMoveTarget", () => {
  it.each([
    ["down: the block below", a.id, "down", b.id],
    ["up: the block above", c.id, "up", b.id],
    ["the first block can't go up", a.id, "up", null],
    ["the last block can't go down", c.id, "down", null],
    ["an unknown id goes nowhere", "gone", "down", null],
  ] as const)("%s", (_name, id, direction, expected) => {
    expect(getMoveTarget([a, b, c], id, direction)).toBe(expected);
  });
});

describe("readMoveKey", () => {
  const key = (key: string, modifiers: object = { altKey: true }) => ({
    key,
    altKey: false,
    ctrlKey: false,
    metaKey: false,
    shiftKey: false,
    ...modifiers,
  });

  it.each([
    ["Alt+Up", key("ArrowUp"), "up"],
    ["Alt+Down", key("ArrowDown"), "down"],
  ])("moves: %s", (_name, e, expected) => {
    expect(readMoveKey(e)).toBe(expected);
  });

  it.each([
    ["a plain arrow", key("ArrowUp", {})],
    ["Alt+Left (browser back)", key("ArrowLeft")],
    ["Ctrl+Alt+Down", key("ArrowDown", { altKey: true, ctrlKey: true })],
    ["Alt+Shift+Down", key("ArrowDown", { altKey: true, shiftKey: true })],
  ])("must NOT move: %s", (_name, e) => {
    expect(readMoveKey(e)).toBeNull();
  });
});
