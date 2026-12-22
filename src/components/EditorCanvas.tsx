import { Fragment, useEffect, useRef } from "react";
import { useAppDispatch, useAppSelector } from "../store/hooks";
import {
  createPage,
  moveBlock,
  selectActivePageBlocks,
} from "../store/pageSlice";
import { focusBlockAt, setFocusedBlockId } from "../store/editorSlice";
import SlashMenu from "./SlashMenu";
import PageTitle from "./PageTitle";
import PageActions from "./PageActions";
import AILoadingIndicator from "./AILoadingIndicator";
import Logo from "./Logo";
import { DragDropProvider } from "@dnd-kit/react";
import { isSortable } from "@dnd-kit/react/sortable";
import SortableBlock from "./SortableBlock";
import type { DragDropManager, DragEndEvent } from "@dnd-kit/react";
import { getFocusAfterDelete } from "../utils/blockFocus";
import { getCaretOffset } from "../utils/caret";
import { closeSlashMenu, selectCanEdit } from "../store/uiSlice";

export default function EditorCanvas() {
  const dispatch = useAppDispatch();
  const aiLoadingHere = useAppSelector(
    (s) => s.ui.aiPageId !== null && s.ui.aiPageId === s.pages.activePageId,
  );
  const aiAfterId = useAppSelector((s) => s.ui.aiAfterId);
  const canEdit = useAppSelector(selectCanEdit);
  const blocks = useAppSelector(selectActivePageBlocks);
  const activePage = useAppSelector((state) =>
    state.pages.list.find((p) => p.id === state.pages.activePageId),
  );

  // Same rule as insertAIBlocks: below the block that asked, or at the end if
  // that block is gone. The loader must show where the reply will land.
  const askingBlockExists = blocks.some((b) => b.id === aiAfterId);

  /**
   * Editor will fire too early.
   * React fires effect s bottom up -
   */
  useEffect(() => {
    // Only auto-focus on a genuinely blank new page
    // One block + empty content = "just created, ready to type"
    // Anything else = existing page, let user click
    const firstBlock = blocks[0];

    if (blocks.length === 1 && firstBlock && firstBlock.content === "") {
      dispatch(setFocusedBlockId(firstBlock.id));
    }
    // Intentionally keyed on page id only — we want this to fire on page
    // switch, not on every block edit. blocks is read fresh from the closure.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [activePage?.id]);

  // Pressing the drag handle takes focus from the text before the drag starts,
  // so the caret has to be read on the way in.
  const caretBeforeDrag = useRef<{ id: string; caretOffset: number } | null>(
    null,
  );

  const rememberCaret = () => {
    const el = document.activeElement;
    const id = el instanceof HTMLElement ? el.dataset.blockId : undefined;
    caretBeforeDrag.current =
      el instanceof HTMLElement && id
        ? { id, caretOffset: getCaretOffset(el) ?? 0 }
        : null;
  };

  // onDragEnd is too early: the library still animates the block into place and
  // moves its element after that, which would lose the caret again.
  const restoreCaretWhenLanded = (manager: DragDropManager) => {
    const caret = caretBeforeDrag.current;
    if (!caret) return;

    const check = () => {
      if (manager.dragOperation.status.idle) dispatch(focusBlockAt(caret));
      else requestAnimationFrame(check);
    };
    requestAnimationFrame(check);
  };

  const handleOnDragEnd = (event: DragEndEvent, manager: DragDropManager) => {
    // A keyboard drag keeps focus on the handle, ready for the next one
    if (event.operation.activatorEvent instanceof PointerEvent) {
      restoreCaretWhenLanded(manager);
    }

    if (event.canceled) return;
    const { source } = event.operation;

    if (!isSortable(source)) return;

    const { initialIndex, index } = source;

    if (initialIndex === index) return;

    const activeId = String(source.id); // who is moving -> "A"

    if (blocks[initialIndex]?.id !== activeId) {
      console.warn("[dnd] store and library disagree — move skipped", {
        activeId,
        initialIndex,
      });
      return;
    }

    const overId = blocks[index]?.id; // whose seat A takes -> "C"
    if (!overId) return;

    dispatch(moveBlock({ activeId, overId }));
  };

  if (!activePage) {
    return (
      <div className="flex flex-1 flex-col items-center justify-center gap-3.5 text-ink-muted">
        <Logo className="size-13" />
        <p className="text-[17px]">No page open</p>
        <button
          type="button"
          disabled={!canEdit}
          onClick={() => dispatch(createPage())}
          className="min-h-10 rounded-lg bg-accent px-3.5 text-sm font-medium text-on-accent disabled:cursor-not-allowed disabled:opacity-40"
        >
          Create a page
        </button>
      </div>
    );
  }

  return (
    <>
      {/* The whole desk beside the page list scrolls, so the wheel works next to
          the sheet too. The padding keeps room for the sidebar button on the left
          and, from xl up, for PageActions on the right. With the page list
          closed, the left padding centres the sheet (56rem wide): `margin: auto`
          can't be animated. */}
      <div className="flex-1 overflow-auto bg-sheet md:bg-transparent md:pl-[calc((1-var(--sidebar-open))*max(5rem,(100vw-56rem)/2))] md:pr-[calc(5rem-var(--sidebar-open)*3.5rem)] xl:pr-48">
        {/* The sheet of paper. It must stay a direct child of the scrolling div:
            the slash menu measures against both. The ::before is the margin line;
            the drag handles sit between it and the text, so keep that gap. */}
        <div
          data-editor-column
          className="relative min-h-full max-w-4xl bg-sheet pb-24 pl-12 pr-5 pt-16 before:absolute before:bottom-0 before:top-13 before:left-[34px] before:w-px before:bg-margin-line md:mt-7 md:min-h-[calc(100%-1.75rem)] md:rounded-t-md md:pl-20 md:pr-10 md:shadow-sheet md:before:left-9 md:before:top-0 lg:pl-26 lg:pr-22 lg:before:left-15"
        >
          <PageActions />
          {/* The key makes a new element for each page, which replays the fade.
              The sheet itself stays, so only the writing changes. */}
          <div
            key={activePage.id}
            className="page-enter"
            onPointerDownCapture={rememberCaret}
          >
            <div className="mb-3.5">
              <PageTitle />
            </div>

            {/* Block list */}
            <DragDropProvider
              onDragEnd={handleOnDragEnd}
              onDragStart={() => dispatch(closeSlashMenu())}
            >
              {blocks.map((block, index) => (
                // The loader comes and goes inside the keyed group, so React keeps
                // every block's element, and the caret in it, as they are.
                <Fragment key={block.id}>
                  <SortableBlock
                    index={index}
                    block={block}
                    focusAfterDeleteId={getFocusAfterDelete(blocks, index)}
                    isOnlyBlock={blocks.length === 1}
                  />
                  {aiLoadingHere && block.id === aiAfterId && (
                    <AILoadingIndicator />
                  )}
                </Fragment>
              ))}
            </DragDropProvider>
            {aiLoadingHere && !askingBlockExists && <AILoadingIndicator />}
          </div>
          {/* Always rendered: screen readers announce a change inside a status
              region, but often miss one that appears with its text already in it */}
          <p role="status" className="sr-only">
            {aiLoadingHere ? "Generating notes…" : ""}
          </p>

          {/* Inside the scrolling column, so it scrolls with the text */}
          <SlashMenu />
        </div>
      </div>
    </>
  );
}
