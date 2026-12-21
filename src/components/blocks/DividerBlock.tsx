import { useRef, type KeyboardEvent } from "react";
import type { Block } from "../../types";
import { useAppDispatch, useAppSelector } from "../../store/hooks";
import { useBlockFocus } from "../../hooks/useBlockFocus";
import { setFocusedBlockId } from "../../store/editorSlice";
import { addBlock, deleteBlock, updateBlock } from "../../store/pageSlice";
import { selectCanEdit } from "../../store/uiSlice";
import { createBlock, defaultPropertiesFor } from "../../services/BlockEngine";

interface DividerBlockProps {
  block: Block;
  focusAfterDeleteId: string | null;
  isOnlyBlock: boolean;
}

// A divider has no text, but it must still be able to hold focus: otherwise it
// can't receive the key that deletes it, and focus handed to it is lost.
export default function DividerBlock({
  block,
  focusAfterDeleteId,
  isOnlyBlock,
}: DividerBlockProps) {
  const dispatch = useAppDispatch();
  const canEdit = useAppSelector(selectCanEdit);
  const divRef = useRef<HTMLDivElement>(null);

  useBlockFocus(block.id, divRef);

  const handleKeyDown = (e: KeyboardEvent<HTMLDivElement>) => {
    if (!canEdit) return;

    if (e.key === "Enter") {
      e.preventDefault();
      const paragraph = createBlock("paragraph");
      dispatch(addBlock({ afterId: block.id, block: paragraph }));
      dispatch(setFocusedBlockId(paragraph.id));
      return;
    }

    if (e.key === "Backspace" || e.key === "Delete") {
      e.preventDefault();
      // Holding Backspace to clear the text below must stop here, not delete
      // the divider too. It takes a fresh press.
      if (e.repeat) return;

      if (isOnlyBlock) {
        // Deleting it would leave a page with nowhere to type
        dispatch(
          updateBlock({
            id: block.id,
            content: "",
            type: "paragraph",
            properties: defaultPropertiesFor("paragraph"),
          }),
        );
        dispatch(setFocusedBlockId(block.id));
        return;
      }

      dispatch(deleteBlock({ id: block.id }));
      dispatch(setFocusedBlockId(focusAfterDeleteId));
    }
  };

  // The padding makes the 1px line easier to click
  return (
    <div
      ref={divRef}
      tabIndex={canEdit ? 0 : undefined}
      role="group"
      aria-label="Divider"
      onKeyDown={handleKeyDown}
      className="group/divider -mx-2 rounded-md px-2 py-3.5 outline-none focus:bg-accent-soft"
      data-block-id={block.id}
    >
      <hr className="border-line group-focus/divider:border-accent" />
    </div>
  );
}
