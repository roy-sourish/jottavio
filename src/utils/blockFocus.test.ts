import { describe, expect, it } from "vitest";
import { createBlock } from "../services/BlockEngine";
import { getFocusAfterDelete } from "./blockFocus";

const a = createBlock("paragraph");
const divider = createBlock("divider");
const c = createBlock("paragraph");

describe("getFocusAfterDelete", () => {
  it.each([
    ["last block: the one above", [a, divider, c], 2, divider.id],
    ["middle block: the one above, not below", [a, divider, c], 1, a.id],
    ["first block: the one below", [a, c], 0, c.id],
    ["first block above a divider: the divider", [a, divider], 0, divider.id],
    ["the only block: nothing to focus", [a], 0, null],
  ])("%s", (_name, blocks, index, expected) => {
    expect(getFocusAfterDelete(blocks, index)).toBe(expected);
  });
});
