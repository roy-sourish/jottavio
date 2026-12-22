import type { Block } from "../types";

/** Which way Alt+arrow moves a block, or null for any other key. */
export const readMoveKey = (e: {
  key: string;
  altKey: boolean;
  ctrlKey: boolean;
  metaKey: boolean;
  shiftKey: boolean;
}): "up" | "down" | null => {
  if (!e.altKey || e.ctrlKey || e.metaKey || e.shiftKey) return null;
  if (e.key === "ArrowUp") return "up";
  if (e.key === "ArrowDown") return "down";
  return null;
};

/** The block whose place `id` takes when it moves one step, or null at the edge. */
export const getMoveTarget = (
  blocks: Block[],
  id: string,
  direction: "up" | "down",
): string | null => {
  const index = blocks.findIndex((b) => b.id === id);
  if (index === -1) return null;
  return blocks[direction === "up" ? index - 1 : index + 1]?.id ?? null;
};
