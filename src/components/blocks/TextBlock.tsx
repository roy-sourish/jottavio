import {
  useEffect,
  useRef,
  type ClipboardEvent,
  type InputEvent,
  type KeyboardEvent,
} from "react";

// --- Types -------------------------------------------
import type { Block, BlockType } from "../../types";

// --- Hooks -------------------------------------------
import {
  useAppDispatch,
  useAppSelector,
  useAppStore,
} from "../../store/hooks";
import { useBlockFocus } from "../../hooks/useBlockFocus";
import { useSlashConfirm } from "../../hooks/useSlashConfirm";

// --- Redux Slice -------------------------------------
import { focusBlockAt, setFocusedBlockId } from "../../store/editorSlice";
import {
  addBlock,
  deleteBlock,
  mergeWithPrevious,
  restorePrompt,
  selectActivePageBlocks,
  updateBlock,
} from "../../store/pageSlice";
import {
  clearSlashConfirmRequest,
  closeSlashMenu,
  openSlashMenu,
  selectCanEdit,
  setSlashQuery,
  setSlashSelectedIndex,
} from "../../store/uiSlice";

// --- Services -----------------------------------------
import { createBlock } from "../../services/BlockEngine";
import {
  filterCommands,
  readSlashQuery,
  shouldOpenSlashMenu,
  splitAIPrompt,
} from "../../services/SlashParser";
import { generateAIBlocks } from "../../store/aiThunks";
import { toast } from "react-toastify";
import { getErrorMessage } from "../../utils/errorMessage";
import { splitText } from "../../utils/blockText";
import { getEnterAction, typeAfterSplit } from "../../utils/enterKey";
import { getCaretOffset, getSelectionOffsets } from "../../utils/caret";
import { escapeHtml, normalizePastedText } from "../../utils/pasteText";
import { placeMenu, type MenuPlacement } from "../../utils/menuPlacement";
import { SLASH_MENU_ID, slashOptionId } from "../../utils/slashMenuIds";
import CodeLanguage from "./CodeLanguage";
import TodoCheckbox from "./TodoCheckbox";

const TEXT = "py-1 text-[17px] leading-[1.65]";
const HEADING = "py-1 font-serif font-semibold tracking-[-0.01em] leading-[1.28]";

// Space around a block belongs in SortableBlock, which also places the drag
// handle. Here it would push the text down and leave the handle behind.
const TYPE_CLASSNAMES: Partial<Record<BlockType, string>> = {
  heading_1: `${HEADING} text-[32px]`,
  heading_2: `${HEADING} text-[25px]`,
  heading_3: `${HEADING} text-xl`,
  quote:
    "border-l-2 border-accent py-0.5 pl-5.5 font-serif text-[19px] italic leading-[1.6]",
  // The space at the top holds the language picker
  code: "rounded-lg bg-tint px-4.5 pb-4 pt-10 font-mono text-sm leading-[1.7]",
};

const DONE = `${TEXT} text-ink-muted line-through`;

interface TextBlockProps {
  block: Block;
  focusAfterDeleteId: string | null;
  isOnlyBlock: boolean;
}

// The line holding the "/", in viewport coordinates. Called right after "/" is
// typed, so step back one character to line the menu up with the "/" itself.
const measureSlashLine = (el: HTMLElement): DOMRect => {
  const selection = window.getSelection();
  if (selection?.rangeCount) {
    const range = selection.getRangeAt(0).cloneRange();
    if (
      range.startContainer.nodeType === Node.TEXT_NODE &&
      range.startOffset > 0
    ) {
      range.setStart(range.startContainer, range.startOffset - 1);
    }
    const rect = range.getBoundingClientRect();
    // rect is non-zero — cursor has real geometry
    if (rect.top !== 0 || rect.left !== 0) return rect;
  }
  // Fallback: use the block element's own position
  // Happens when the selection has no geometry to measure
  return el.getBoundingClientRect();
};

// Placed using what is visible now, then converted to the editor column's
// coordinates, because the menu is positioned inside it and scrolls with it.
const measureMenuPlacement = (el: HTMLElement): MenuPlacement | null => {
  const column = el.closest("[data-editor-column]");
  const scroller = column?.parentElement;
  if (!column || !scroller) return null;

  const visible = scroller.getBoundingClientRect();
  // An on-screen keyboard shrinks only the visual viewport
  const viewport = window.visualViewport;
  const screenBottom = viewport
    ? viewport.offsetTop + viewport.height
    : window.innerHeight;

  const placement = placeMenu(measureSlashLine(el), {
    top: visible.top,
    bottom: Math.min(visible.bottom, screenBottom),
    left: visible.left,
    right: visible.left + scroller.clientWidth, // without the scrollbar
  });

  const origin = column.getBoundingClientRect();
  return {
    ...placement,
    top: placement.top - origin.top,
    left: placement.left - origin.left,
  };
};

export default function TextBlock({
  block,
  focusAfterDeleteId,
  isOnlyBlock,
}: TextBlockProps) {
  const slashMenuOpen = useAppSelector((s) => s.ui.slashMenuOpen);
  const slashMenuBlockId = useAppSelector((s) => s.ui.slashMenuBlockId);
  const slashMenuStartIndex = useAppSelector((s) => s.ui.slashMenuStartIndex);
  const slashMenuQuery = useAppSelector((s) => s.ui.slashMenuQuery);
  const slashSelectedIndex = useAppSelector((s) => s.ui.slashSelectedIndex);
  const slashConfirmRequest = useAppSelector((s) => s.ui.slashConfirmRequest);
  const isMyMenu = slashMenuOpen && slashMenuBlockId === block.id;

  const canEdit = useAppSelector(selectCanEdit);

  const dispatch = useAppDispatch();
  const store = useAppStore();
  const divRef = useRef<HTMLDivElement>(null);
  const { handleConfirm } = useSlashConfirm(block, divRef);

  // Init DOM text on mount (only once - never run again)
  useEffect(() => {
    if (divRef.current) {
      divRef.current.innerText = block.content;
    }
    // block.content is left out on purpose: the DOM owns the text once mounted.
    // Rewriting it on every keystroke would move the caret to the start.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  // After the effect above: the text must be there before the caret is placed
  useBlockFocus(block.id, divRef);

  useEffect(() => {
    if (!slashConfirmRequest || !isMyMenu) return;
    handleConfirm(slashConfirmRequest);
    dispatch(clearSlashConfirmRequest());
  }, [slashConfirmRequest, isMyMenu, handleConfirm, dispatch]);

  const handleInput = (e: InputEvent<HTMLDivElement>) => {
    const raw = divRef.current?.innerText ?? "";
    // contenteditable inserts a trainling \n when empty - normalize to ""
    // contentEditable elements in browser silently converts trailing regualar
    // spaces  to &nbsp; (non-breaking space, unicode \u00a0) to preserve spacing.
    // "\u00a0" !== " " -> true  so .endsWith(" ") returns fasle
    const normalized = raw === "\n" ? "" : raw.replace(/\u00a0/g, " ");
    dispatch(updateBlock({ id: block.id, content: normalized }));

    // Chrome leaves a <br> behind when the last character is deleted, which stops
    // :empty from matching and hides the placeholder. Skip it mid-composition:
    // changing the DOM then could interrupt IME input.
    if (raw === "\n" && !e.nativeEvent.isComposing) {
      divRef.current?.replaceChildren();
    }

    // --- Slash menu: open, track or close it from where the caret really is ---
    // Done here, not in keydown: keydown runs before the character is inserted,
    // so it would have to guess the resulting text and caret.
    const caret = divRef.current ? getCaretOffset(divRef.current) : null;

    if (isMyMenu) {
      const query =
        caret === null
          ? null
          : readSlashQuery(normalized, slashMenuStartIndex, caret);

      if (query !== null) {
        dispatch(setSlashQuery(query));
        return;
      }
      dispatch(closeSlashMenu());
    }

    // Only a typed "/" opens it, so it stays closed after Escape
    if (
      e.nativeEvent.data === "/" &&
      caret !== null &&
      shouldOpenSlashMenu(normalized, caret, block.type)
    ) {
      const position = divRef.current && measureMenuPlacement(divRef.current);
      if (!position) return;

      dispatch(
        openSlashMenu({ blockId: block.id, position, startIndex: caret - 1 }),
      );
    }
  };

  // plaintext-only already drops formatting, so the browser handles most pastes.
  // Only text ending in a newline needs help: see normalizePastedText.
  const handlePaste = (e: ClipboardEvent<HTMLDivElement>) => {
    const pasted = e.clipboardData.getData("text/plain");
    if (!/[\r\n]$/.test(pasted)) return;

    e.preventDefault();
    const text = normalizePastedText(pasted);
    if (text === "") return;

    // Deprecated, but the only insert that keeps the browser's undo history.
    // Not "insertText": it splits lines into <div>s, which breaks caret offsets.
    // It fires onInput, so handleInput saves the result as usual.
    document.execCommand("insertHTML", false, escapeHtml(text));
  };

  // The DOM owns the text once mounted, so a change made by code (not typing)
  // must be written to both. Otherwise the next keystroke saves the old text back.
  const replaceText = (content: string) => {
    if (divRef.current) divRef.current.innerText = content;
    dispatch(updateBlock({ id: block.id, content }));
  };

  const splitAtCaret = () => {
    const end = block.content.length;
    const selection = (divRef.current &&
      getSelectionOffsets(divRef.current)) ?? { start: end, end };
    const { before, after } = splitText(
      block.content,
      selection.start,
      selection.end,
    );

    // createBlock starts a to-do unchecked, even when a checked one is split:
    // the new half is new work.
    const newType = typeAfterSplit(block.type);

    // Nothing before the caret: add the empty block above instead, so this
    // block keeps its type (and its tick) along with its text.
    if (before === "" && after !== "") {
      dispatch(
        addBlock({ beforeId: block.id, block: createBlock(newType) }),
      );
      if (after !== block.content) replaceText(after);
      dispatch(focusBlockAt({ id: block.id, caretOffset: 0 }));
      return;
    }

    if (before !== block.content) replaceText(before);
    const newBlock = createBlock(newType, after);
    dispatch(addBlock({ afterId: block.id, block: newBlock }));
    dispatch(focusBlockAt({ id: newBlock.id, caretOffset: 0 }));
  };

  // Backspace with the caret at the very start of the text
  const mergeUp = () => {
    const blocks = selectActivePageBlocks(store.getState());
    const previous = blocks[blocks.findIndex((b) => b.id === block.id) - 1];
    if (!previous) return;

    // The text is about to move, so the menu's "/" position would be wrong
    if (isMyMenu) dispatch(closeSlashMenu());

    if (previous.type === "divider") {
      dispatch(setFocusedBlockId(previous.id));
      return;
    }

    if (previous.content !== "" && divRef.current) {
      divRef.current.innerText = previous.content + block.content;
    }
    dispatch(mergeWithPrevious({ id: block.id }));
    dispatch(
      focusBlockAt({ id: block.id, caretOffset: previous.content.length }),
    );
  };

  const handleKeyDown = async (e: KeyboardEvent<HTMLDivElement>) => {
    // While text is being composed (Japanese, Chinese, Korean...), keys belong to
    // the input method: Enter accepts a word, arrows pick a suggestion. Safari
    // sends that Enter after composition ends, marked only by keyCode 229.
    if (e.nativeEvent.isComposing || e.keyCode === 229) return;

    // --- Slash Menu keyboard handling --------------------------------------
    if (isMyMenu) {
      if (e.key === "ArrowDown" || e.key === "ArrowUp") {
        e.preventDefault();
        const commands = filterCommands(slashMenuQuery);
        if (commands.length === 0) return;
        const delta = e.key === "ArrowDown" ? 1 : -1;
        const activeSlashindex =
          (slashSelectedIndex + delta + commands.length) % commands.length;
        dispatch(setSlashSelectedIndex(activeSlashindex));
        return;
      }

      if (e.key === "Enter") {
        const selected = filterCommands(slashMenuQuery)[slashSelectedIndex];
        if (selected) {
          e.preventDefault();
          handleConfirm(selected);
          return;
        }
        // "No results": it's just text, so carry on as a normal Enter
        dispatch(closeSlashMenu());
      }

      // Focus is about to leave the block, so nothing could control the menu
      if (e.key === "Tab") dispatch(closeSlashMenu());

      if (e.key === "Escape") {
        dispatch(closeSlashMenu());
        return;
      }
    }

    // ---- Normal block handling ------------------------------------------------
    if (e.key === "Enter" && !e.shiftKey) {
      const action = getEnterAction(block, e.ctrlKey || e.metaKey);

      // Left to the browser, which adds the line break and can undo it too.
      // Checked before /ai: in code that is just text, and must not be sent.
      if (action === "newline") return;

      e.preventDefault();

      if (action === "exit") {
        const below = createBlock("paragraph");
        dispatch(addBlock({ afterId: block.id, block: below }));
        dispatch(setFocusedBlockId(below.id));
        return;
      }

      // AI Trigger ----------------
      // The end of the selection, so select-all + Enter runs the whole prompt
      const caret =
        (divRef.current && getSelectionOffsets(divRef.current)?.end) ??
        block.content.length;
      const ai = splitAIPrompt(block.content, caret);
      const { activePageId: pageId } = store.getState().pages;
      if (ai && pageId !== null) {
        // One request at a time. Say so and keep the prompt: the loader may
        // be on another page, where the user can't see it.
        const { aiPageId } = store.getState().ui;
        if (aiPageId !== null) {
          toast.info(
            aiPageId === pageId
              ? "Still generating. Try again when it's done."
              : "Still generating on another page. Try again when it's done.",
            { toastId: "ai-busy" },
          );
          return;
        }

        replaceText(ai.rest);
        if (ai.rest !== "") {
          dispatch(focusBlockAt({ id: block.id, caretOffset: 0 }));
        }

        try {
          // TODO: from user settings when a 2nd provider + picker exist
          await dispatch(
            generateAIBlocks({
              prompt: ai.query,
              provider: "gemini",
              pageId,
              afterId: block.id,
            }),
          ).unwrap();
        } catch (error) {
          // Read before restoring: that can replace this block. If the block,
          // its text or the caret changed, the user has moved on, so leave the
          // caret alone.
          const el = divRef.current;
          const stillHere =
            el !== null &&
            document.activeElement === el &&
            el.innerText === ai.rest &&
            getCaretOffset(el) === 0;

          const restored = createBlock("paragraph", ai.command);
          dispatch(
            restorePrompt({ pageId, blockId: block.id, block: restored }),
          );
          if (stillHere) dispatch(setFocusedBlockId(restored.id));
          toast.error(getErrorMessage(error, "Failed to generate blocks"));
        }

        return;
      }

      if (action === "to-paragraph") {
        // {} and not undefined, which updateBlock reads as "leave them alone"
        dispatch(
          updateBlock({ id: block.id, type: "paragraph", properties: {} }),
        );
        return;
      }

      splitAtCaret();
    }

    if (e.key === "Backspace" && block.content === "" && !isOnlyBlock) {
      e.preventDefault();
      dispatch(deleteBlock({ id: block.id }));
      dispatch(setFocusedBlockId(focusAfterDeleteId));
      return;
    }

    if (e.key === "Backspace" && block.content !== "" && divRef.current) {
      const selection = getSelectionOffsets(divRef.current);
      if (selection?.start === 0 && selection.end === 0) {
        e.preventDefault();
        mergeUp();
      }
    }
  };

  // Focus stays in the text while the menu is open, so this is how a screen reader
  // learns which item is highlighted.
  const highlighted = isMyMenu
    ? filterCommands(slashMenuQuery)[slashSelectedIndex]
    : undefined;

  const isDone = block.type === "todo" && block.properties?.checked === true;
  const typeClassName = isDone ? DONE : (TYPE_CLASSNAMES[block.type] ?? TEXT);

  // One component for every text type, with the extras beside the text. A block
  // changes type while the caret is in it (slash menu, Backspace); a component
  // per type would replace the element, and the caret would go with it.
  //
  // whitespace-pre-wrap: by default the browser collapses runs of spaces and
  // trailing spaces, so innerText can be shorter than the saved content. Keeping
  // them 1:1 stops spaces being lost and lets caret offsets index into content.
  //
  // plaintext-only: content is a plain string, so formatting from a paste or
  // Ctrl+B would be shown but never saved, and its elements would break the 1:1.
  return (
    <div className="relative flex">
      {block.type === "todo" && <TodoCheckbox block={block} />}
      <div
        ref={divRef}
        contentEditable={canEdit ? "plaintext-only" : false}
        suppressContentEditableWarning
        role="combobox"
        aria-expanded={isMyMenu}
        aria-haspopup="listbox"
        aria-autocomplete="list"
        aria-controls={isMyMenu ? SLASH_MENU_ID : undefined}
        aria-activedescendant={highlighted && slashOptionId(highlighted.id)}
        onInput={handleInput}
        onPaste={handlePaste}
        onKeyDown={handleKeyDown}
        className={`min-h-6 min-w-0 flex-1 whitespace-pre-wrap caret-accent outline-none ${typeClassName}`}
        data-block-id={block.id}
        // An empty page has nothing else on it, so its hint shows without focus too
        data-show-placeholder={isOnlyBlock && canEdit ? "" : undefined}
        data-placeholder="Type something, or press '/' for commands..."
      />
      {block.type === "code" && <CodeLanguage block={block} />}
    </div>
  );
}
