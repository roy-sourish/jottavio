import type { Block } from "../types";

/**
 * The block that takes focus when the one at `index` is deleted: the block
 * above, or the one below when there's nothing above. `null` only if it's the
 * last block left.
 */
export const getFocusAfterDelete = (
  blocks: Block[],
  index: number,
): string | null => blocks[index - 1]?.id ?? blocks[index + 1]?.id ?? null;
