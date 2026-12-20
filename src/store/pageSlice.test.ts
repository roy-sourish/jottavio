import { afterEach, describe, expect, it, vi } from "vitest";
import { createBlock } from "../services/BlockEngine";
import { createBlankPage } from "../services/PageEngine";
import type { Block } from "../types";
import reducer, {
  addBlock,
  createPage,
  deleteBlock,
  insertAIBlocks,
  mergeWithPrevious,
  moveBlock,
  updateBlock,
} from "./pageSlice";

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

describe("mergeWithPrevious", () => {
  const heading = createBlock("heading_1", "Title ");
  const todo = createBlock("todo", "task");
  const empty = createBlock("paragraph");
  const divider = createBlock("divider");

  it.each([
    ["joins the text, keeping the upper type", [heading, b], b, "Title b", "heading_1"],
    ["keeps this type when the block above is empty", [empty, heading], heading, "Title ", "heading_1"],
  ] as const)("must change: %s", (_name, blocks, target, content, type) => {
    const next = reducer(
      stateWith([...blocks]),
      mergeWithPrevious({ id: target.id }),
    );
    expect(next.list[0]?.blocks).toHaveLength(1);
    expect(next.list[0]?.blocks[0]).toMatchObject({
      id: target.id,
      content,
      type,
    });
  });

  it("takes the upper block's properties, so none are left from the old type", () => {
    const next = reducer(
      stateWith([heading, todo]),
      mergeWithPrevious({ id: todo.id }),
    );
    expect(next.list[0]?.blocks[0]?.properties).toBeUndefined();
  });

  it.each([
    ["the first block", [a, b], a.id],
    ["a block below a divider", [divider, b], b.id],
    ["an unknown id", [a, b], "gone"],
  ])("must NOT change: %s", (_name, blocks, id) => {
    const before = stateWith(blocks);
    expect(reducer(before, mergeWithPrevious({ id }))).toEqual(before);
  });
});

describe("createPage", () => {
  it("adds the page carried by the action and opens it", () => {
    const action = createPage();
    const next = reducer(stateWith([a]), action);
    expect(next.list.at(-1)).toEqual(action.payload);
    expect(next.activePageId).toBe(action.payload.id);
  });

  it("is pure: the same action gives the same result twice", () => {
    const before = stateWith([a]);
    const action = createPage();
    expect(reducer(before, action)).toEqual(reducer(before, action));
  });
});

describe("block actions set updatedAt to the time they were dispatched", () => {
  afterEach(() => vi.useRealTimers());

  it.each([
    ["addBlock", () => addBlock({ afterId: a.id, block: added })],
    ["updateBlock", () => updateBlock({ id: a.id, content: "x" })],
    ["deleteBlock", () => deleteBlock({ id: a.id })],
    ["mergeWithPrevious", () => mergeWithPrevious({ id: b.id })],
    ["moveBlock", () => moveBlock({ activeId: a.id, overId: b.id })],
    [
      "insertAIBlocks",
      (pageId: string) =>
        insertAIBlocks({ pageId, afterId: a.id, blocks: [added] }),
    ],
  ])("%s", (_name, makeAction) => {
    vi.useFakeTimers({ now: 1000 });
    const before = stateWith([a, b]);
    const action = makeAction(before.list[0]?.id ?? "");

    // The clock moves on: a reducer that read it would now give 5000
    vi.setSystemTime(5000);
    expect(reducer(before, action).list[0]?.updatedAt).toBe(1000);
  });
});
