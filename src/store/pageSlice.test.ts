import { describe, expect, it } from "vitest";
import { createBlock } from "../services/BlockEngine";
import { createBlankPage } from "../services/PageEngine";
import type { Block } from "../types";
import reducer, { addBlock } from "./pageSlice";

const stateWith = (blocks: Block[]) => {
  const page = { ...createBlankPage(), blocks };
  return { list: [page], activePageId: page.id };
};
const contents = (state: ReturnType<typeof reducer>) =>
  state.list[0]?.blocks.map((b) => b.content);

const a = createBlock("paragraph", "a");
const b = createBlock("paragraph", "b");
const added = createBlock("paragraph", "new");

describe("addBlock", () => {
  it.each([
    ["after a block", { afterId: a.id }, ["a", "new", "b"]],
    ["before a block", { beforeId: b.id }, ["a", "new", "b"]],
    ["before the first block", { beforeId: a.id }, ["new", "a", "b"]],
    ["at the end for afterId null", { afterId: null }, ["a", "b", "new"]],
    ["at the end for an unknown id", { beforeId: "gone" }, ["a", "b", "new"]],
  ])("inserts %s", (_name, position, expected) => {
    const next = reducer(
      stateWith([a, b]),
      addBlock({ ...position, block: added }),
    );
    expect(contents(next)).toEqual(expected);
  });
});
