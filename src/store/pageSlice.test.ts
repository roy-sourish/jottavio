import { afterEach, describe, expect, it, vi } from "vitest";
import { createBlock } from "../services/BlockEngine";
import { createBlankPage } from "../services/PageEngine";
import type { Block } from "../types";
import reducer, {
  addBlock,
  createPage,
  deleteBlock,
  deletePage,
  insertAIBlocks,
  mergeWithPrevious,
  moveBlock,
  restorePrompt,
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

describe("moveBlock", () => {
  const c = createBlock("paragraph", "c");

  it.each([
    ["up to the start", c.id, a.id, ["c", "a", "b"]],
    ["down to the end", a.id, c.id, ["b", "c", "a"]],
    // The end hides an index that is too high, because splice clamps it
    ["down by one, into the middle", a.id, b.id, ["b", "a", "c"]],
  ])("must change: %s", (_name, activeId, overId, expected) => {
    const next = reducer(stateWith([a, b, c]), moveBlock({ activeId, overId }));
    expect(contents(next)).toEqual(expected);
  });

  // Same reference, not just equal: the middleware saves when it changes
  it.each([
    ["dropped on itself", b.id, b.id],
    ["an unknown block", "gone", b.id],
    ["an unknown target", b.id, "gone"],
  ])("must NOT change: %s", (_name, activeId, overId) => {
    const before = stateWith([a, b, c]);
    expect(reducer(before, moveBlock({ activeId, overId }))).toBe(before);
  });
});

describe("insertAIBlocks", () => {
  const reply = [createBlock("heading_1", "x"), createBlock("paragraph", "y")];

  it.each([
    ["below the block that asked, in order", a.id, ["a", "x", "y", "b"]],
    ["at the end for afterId null", null, ["a", "b", "x", "y"]],
    ["at the end if the block was deleted", "gone", ["a", "b", "x", "y"]],
  ])("must change: %s", (_name, afterId, expected) => {
    const before = stateWith([a, b]);
    const pageId = before.list[0]?.id ?? "";
    const next = reducer(
      before,
      insertAIBlocks({ pageId, afterId, blocks: reply }),
    );
    expect(contents(next)).toEqual(expected);
  });

  it("must NOT change anything if the page was deleted", () => {
    const before = stateWith([a, b]);
    const action = insertAIBlocks({
      pageId: "gone",
      afterId: a.id,
      blocks: reply,
    });
    expect(reducer(before, action)).toBe(before);
  });

  it("must NOT change anything for an empty reply", () => {
    const before = stateWith([a, b]);
    const pageId = before.list[0]?.id ?? "";
    const action = insertAIBlocks({ pageId, afterId: a.id, blocks: [] });
    expect(reducer(before, action)).toBe(before);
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

describe("restorePrompt", () => {
  const prompt = createBlock("paragraph", "/ai cats");
  const empty = createBlock("paragraph");
  const divider = createBlock("divider");

  it.each([
    ["replaces the block if it's still empty", [a, empty, b], empty.id, ["a", "/ai cats", "b"]],
    ["keeps text typed while waiting, and goes below it", [a, b], a.id, ["a", "/ai cats", "b"]],
    ["keeps a divider chosen while waiting", [divider, b], divider.id, ["", "/ai cats", "b"]],
    ["goes at the end if the block was deleted", [a, b], "gone", ["a", "b", "/ai cats"]],
  ])("%s", (_name, blocks, blockId, expected) => {
    const before = stateWith(blocks);
    const pageId = before.list[0]?.id ?? "";
    const next = reducer(
      before,
      restorePrompt({ pageId, blockId, block: prompt }),
    );
    expect(contents(next)).toEqual(expected);
  });

  it("keeps the block's type but changes its id, so the text is drawn", () => {
    const heading = createBlock("heading_1");
    const before = stateWith([heading]);
    const pageId = before.list[0]?.id ?? "";
    const next = reducer(
      before,
      restorePrompt({ pageId, blockId: heading.id, block: prompt }),
    );
    expect(next.list[0]?.blocks).toEqual([{ ...prompt, type: "heading_1" }]);
  });

  it("targets the page that asked, not the page now open", () => {
    const asked = { ...createBlankPage(), blocks: [empty] };
    const open = { ...createBlankPage(), blocks: [a] };
    const next = reducer(
      { list: [asked, open], activePageId: open.id },
      restorePrompt({ pageId: asked.id, blockId: empty.id, block: prompt }),
    );
    expect(contents(next)).toEqual(["/ai cats"]);
    expect(next.list[1]).toBe(open); // same reference = untouched
  });

  it("must NOT change anything if the page was deleted", () => {
    const before = stateWith([a]);
    const next = reducer(
      before,
      restorePrompt({ pageId: "gone", blockId: a.id, block: prompt }),
    );
    expect(next).toBe(before);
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

describe("deletePage", () => {
  const pages = (...ids: string[]) =>
    ids.map((id) => ({ ...createBlankPage(), id }));

  it.each([
    ["opens the next page", ["1", "2", "3"], "2", "2", "3"],
    ["opens the previous page when the last one goes", ["1", "2"], "2", "2", "1"],
    ["opens nothing when no page is left", ["1"], "1", "1", null],
    ["keeps the open page when another one goes", ["1", "2", "3"], "3", "1", "3"],
  ])("%s", (_name, ids, activePageId, deleted, expected) => {
    const next = reducer(
      { list: pages(...ids), activePageId },
      deletePage(deleted),
    );
    expect(next.list.map((p) => p.id)).toEqual(
      ids.filter((id) => id !== deleted),
    );
    expect(next.activePageId).toBe(expected);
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
    [
      "restorePrompt",
      (pageId: string) =>
        restorePrompt({ pageId, blockId: a.id, block: added }),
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
