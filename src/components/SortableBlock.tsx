import { useSortable } from "@dnd-kit/react/sortable";
import type { Block as BlockData, BlockType } from "../types";
import Block from "./Block";
import { GripIcon } from "./Icons";
import { useAppSelector } from "../store/hooks";
import { selectCanEdit } from "../store/uiSlice";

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

export default function SortableBlock({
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

  return (
    <div
      ref={ref}
      className={`group relative ${LAYOUT[block.type].space} ${isDragging ? "opacity-50" : ""}`}
    >
      <button
        ref={handleRef}
        type="button"
        aria-label="Drag to reorder block"
        disabled={dragDisabled}
        className={`absolute -left-8 ${LAYOUT[block.type].handle} flex h-7 w-6 items-center justify-center rounded-md text-ink-muted transition-[background-color,opacity] ${
          dragDisabled
            ? "cursor-not-allowed opacity-0 group-hover:opacity-30"
            : "cursor-grab active:cursor-grabbing opacity-0 group-hover:opacity-100 focus:opacity-100 hover:bg-tint"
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
