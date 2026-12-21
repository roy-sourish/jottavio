import { useSortable } from "@dnd-kit/react/sortable";
import type { Block as BlockData } from "../types";
import Block from "./Block";
import { GripIcon } from "./Icons";
import { useAppSelector } from "../store/hooks";
import { selectCanEdit } from "../store/uiSlice";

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
      className={`group relative ${isDragging ? "opacity-50" : ""}`}
    >
      <button
        ref={handleRef}
        type="button"
        aria-label="Drag to reorder block"
        disabled={dragDisabled}
        className={`absolute -left-8 top-1 flex h-7 w-6 items-center justify-center rounded-md text-ink-muted ${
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
