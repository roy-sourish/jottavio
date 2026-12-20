import type React from "react";
import type { Block } from "../types";
import { useAppDispatch, useAppSelector } from "../store/hooks";
import { useCallback } from "react";
import { removeSlashCommand, type SlashCommand } from "../services/SlashParser";
import { closeSlashMenu } from "../store/uiSlice";
import { addBlock, updateBlock } from "../store/pageSlice";
import { createBlock, defaultPropertiesFor } from "../services/BlockEngine";
import { setFocusedBlockId } from "../store/editorSlice";

export function useSlashConfirm(
  block: Block,
  divRef: React.RefObject<HTMLDivElement | null>,
) {
  const dispatch = useAppDispatch();
  const slashMenuStartIndex = useAppSelector((s) => s.ui.slashMenuStartIndex);
  const slashMenuQuery = useAppSelector((s) => s.ui.slashMenuQuery);

  const handleConfirm = useCallback(
    (command: SlashCommand) => {
      let focusTargetId: string;

      const remaining = removeSlashCommand(
        block.content,
        slashMenuStartIndex,
        slashMenuQuery,
      );

      // Decided now, not when the menu opened: a block that still has text is
      // never converted, so its text can't end up hidden inside a divider.
      if (remaining === "") {
        // --- transform path ----------------------------
        dispatch(
          updateBlock({
            id: block.id,
            content: "",
            type: command.blockType,
            properties: defaultPropertiesFor(command.blockType),
          }),
        );

        if (divRef.current) divRef.current.innerText = "";
        focusTargetId = block.id;
      } else {
        // --- insert path --------------------------------
        dispatch(updateBlock({ id: block.id, content: remaining }));
        if (divRef.current) divRef.current.innerText = remaining;
        const newBlock = createBlock(command.blockType);
        dispatch(addBlock({ afterId: block.id, block: newBlock }));
        focusTargetId = newBlock.id;
      }

      // Divider special case -----------
      if (command.blockType === "divider") {
        const emptyParagraph = createBlock("paragraph");
        dispatch(addBlock({ afterId: focusTargetId, block: emptyParagraph }));
        focusTargetId = emptyParagraph.id;
      }

      dispatch(setFocusedBlockId(focusTargetId));
      dispatch(closeSlashMenu());
    },
    [block, divRef, slashMenuStartIndex, slashMenuQuery, dispatch],
  );

  return { handleConfirm };
}
