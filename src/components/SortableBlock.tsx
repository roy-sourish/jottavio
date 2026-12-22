import { memo, type KeyboardEvent } from "react";
import { useSortable } from "@dnd-kit/react/sortable";
import type { Block as BlockData, BlockType } from "../types";
import Block from "./Block";
import { GripIcon } from "./Icons";
import { useAppDispatch, useAppSelector, useAppStore } from "../store/hooks";
import { focusBlockAt } from "../store/editorSlice";
import { moveBlock, selectActivePageBlocks } from "../store/pageSlice";
import { selectCanEdit } from "../store/uiSlice";
import { getMoveTarget, readMoveKey } from "../utils/blockMove";
import { getCaretOffset } from "../utils/caret";

// The space around each type of block, and where its handle goes to line up with
// the middle of the first line.
const LAYOUT: Record<BlockType, { space: string; handle: string }> = {
  paragraph: { space: "", handle: "top-1" },
  heading_1: { space: "mt-5", handle: "top-2.5" },
  heading_2: { space: "mt-4", handle: "top-1.5" },
  heading_3: { space: "mt-3", handle: "top-0.5" },
  todo: { space: "", handle: "top-1" },
  quote: { space: "my-2", handle: "top-[3px]" },
  code: { space: "my-3", handle: "top-[38px]" },
  divider: { space: "my-1", handle: "top-0" },
};

interface SortableBlockProps {
  block: BlockData;
  index: number;
  focusAfterDeleteId: string | null;
  isOnlyBlock: boolean;
}

function SortableBlock({
  block,
  index,
  focusAfterDeleteId,
  isOnlyBlock,
}: SortableBlockProps) {
  const aiLoadingHere = useAppSelector(
    (s) => s.ui.aiPageId !== null && s.ui.aiPageId === s.pages.activePageId,
  );
  const canEdit = useAppSelector(selectCanEdit);
  // Dragging reorders blocks, so it is blocked on a page waiting for an AI reply
  // and in a read-only tab.
  const dragDisabled = aiLoadingHere || !canEdit;
  const { ref, handleRef, isDragging } = useSortable({
    id: block.id,
    index,
    disabled: dragDisabled,
  });

  const dispatch = useAppDispatch();
  const store = useAppStore();

  // Alt+Up/Down moves the block. Handled here, where the key arrives after the
  // block has seen it, so every type of block gets it, dividers included.
  const handleKeyDown = (e: KeyboardEvent<HTMLDivElement>) => {
    const direction = readMoveKey(e);
    if (!direction || dragDisabled || isDragging) return;
    // Already used by the slash menu, or by an input method composing text
    if (e.defaultPrevented || e.nativeEvent.isComposing) return;
    // Alt+Down opens a dropdown
    if (e.target instanceof HTMLSelectElement) return;

    e.preventDefault();
    const blocks = selectActivePageBlocks(store.getState());
    const overId = getMoveTarget(blocks, block.id, direction);
    if (!overId) return;

    // Moving the element can take focus and the caret away, so put them back.
    // Only for the block itself: a focused checkbox or handle isn't the text.
    const target = e.target as HTMLElement;
    const caretOffset =
      target.dataset.blockId === block.id ? (getCaretOffset(target) ?? 0) : null;

    dispatch(moveBlock({ activeId: block.id, overId }));
    if (caretOffset !== null) {
      dispatch(focusBlockAt({ id: block.id, caretOffset }));
    }

    // Follow the block. Next frame: React hasn't moved the element yet.
    const row = e.currentTarget;
    requestAnimationFrame(() => row.scrollIntoView({ block: "nearest" }));
  };

  return (
    <div
      ref={ref}
      onKeyDown={handleKeyDown}
      className={`group relative scroll-my-6 ${LAYOUT[block.type].space} ${isDragging ? "opacity-50" : ""}`}
    >
      {/* Without a mouse there is no hover to reveal it, so there it always shows */}
      <button
        ref={handleRef}
        type="button"
        aria-label="Drag to reorder block"
        disabled={dragDisabled}
        className={`absolute -left-8 ${LAYOUT[block.type].handle} flex h-7 w-6 items-center justify-center rounded-md text-ink-muted transition-[background-color,opacity] ${
          dragDisabled
            ? "cursor-not-allowed opacity-0 group-hover:opacity-30 [@media(hover:none)]:opacity-30"
            : "cursor-grab active:cursor-grabbing opacity-0 group-hover:opacity-100 focus:opacity-100 hover:bg-tint [@media(hover:none)]:opacity-75"
        }`}
      >
        <GripIcon />
      </button>
      <Block
        block={block}
        focusAfterDeleteId={focusAfterDeleteId}
        isOnlyBlock={isOnlyBlock}
      />
    </div>
  );
}

// Typing changes one block, but the whole list re-renders with it. Every prop is
// an id, a number, a boolean, or a block that keeps its reference until it
// changes, so the default comparison skips all the others.
export default memo(SortableBlock);
