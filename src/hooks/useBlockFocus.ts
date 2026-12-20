import { useEffect, type RefObject } from "react";
import { useAppDispatch, useAppSelector } from "../store/hooks";
import { clearFocusedBlockId } from "../store/editorSlice";
import { setCaretOffset } from "../utils/caret";

const moveCursorToEnd = (el: HTMLElement): void => {
  const range = document.createRange();
  const selection = window.getSelection();
  range.selectNodeContents(el);
  range.collapse(false);
  selection?.removeAllRanges();
  selection?.addRange(range);
};

export const useBlockFocus = (
  blockId: string,
  divRef: RefObject<HTMLDivElement | null>,
): void => {
  const dispatch = useAppDispatch();
  const isFocused = useAppSelector(
    (state) => state.editor.focusedBlockId === blockId,
  );

  const caretOffset = useAppSelector((state) =>
    state.editor.focusedBlockId === blockId
      ? state.editor.focusCaretOffset
      : null,
  );

  useEffect(() => {
    if (isFocused && divRef.current) {
      divRef.current.focus();
      if (caretOffset === null) moveCursorToEnd(divRef.current);
      else setCaretOffset(divRef.current, caretOffset);
      dispatch(clearFocusedBlockId());
    }
  }, [isFocused, caretOffset, divRef, dispatch]);
};
