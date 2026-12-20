import { createSlice } from "@reduxjs/toolkit";
import type { PayloadAction } from "@reduxjs/toolkit";
import type { Block, BlockProperties, BlockType, Page } from "../types";
import { createBlankPage } from "../services/PageEngine";

interface PageState {
  list: Page[]; // Array of all the pages
  activePageId: string | null; // Currently selected page
}

type AddBlockPayload = { block: Block } & (
  | { afterId: string | null }
  | { beforeId: string }
);

type MoveBlockPayload = { activeId: string; overId: string };

const initialState: PageState = {
  list: [],
  activePageId: null,
};

/**
 * A reducer whose action also carries the time it was dispatched. Reading the
 * clock inside the reducer would make it impure: replaying the same action
 * would give a different result.
 */
const timestamped = <T extends object>(
  reducer: (
    state: PageState,
    action: PayloadAction<T & { now: number }>,
  ) => void,
) => ({
  reducer,
  prepare: (payload: T) => ({ payload: { ...payload, now: Date.now() } }),
});

const pageSlice = createSlice({
  name: "pages",
  initialState,
  reducers: {
    hydrate(
      state,
      action: PayloadAction<{ list: Page[]; activePageId: string | null }>,
    ) {
      const { list, activePageId } = action.payload;
      state.list = list;
      state.activePageId = activePageId;
    },

    createPage: {
      reducer(state, action: PayloadAction<Page>) {
        state.activePageId = action.payload.id;
        state.list.push(action.payload);
      },
      // Runs before the reducer: ids and timestamps are random input, so they
      // travel in the action and the reducer stays pure.
      prepare: () => ({ payload: createBlankPage() }),
    },

    deletePage(state, action: PayloadAction<string>) {
      const pageId = action.payload;

      const deletedIndex = state.list.findIndex((p) => p.id === pageId);
      // Remove the page
      state.list = state.list.filter((p) => p.id !== pageId);

      // If deleted page was the active page
      if (state.activePageId === pageId) {
        const nextPage = state.list[deletedIndex];
        const previousPage = state.list[deletedIndex - 1];

        // If next page doesn't exists fallback to previous page
        // if previous page also doesn't exist fallback to null;
        // @NOTE: if id is "", || will skip it, so use ??
        state.activePageId = nextPage?.id ?? previousPage?.id ?? null;
      }
    },

    renamePage(state, action: PayloadAction<{ id: string; title: string }>) {
      const newTitle = action.payload.title;
      const pageId = action.payload.id;

      const page = state.list.find((p) => p.id === pageId);
      if (!page) {
        return;
      }
      page.title = newTitle;
    },

    setActivePage(state, action: PayloadAction<string>) {
      const newActivePageId = action.payload;

      state.activePageId = newActivePageId;
    },

    setPageIcon(state, action: PayloadAction<{ id: string; icon: string }>) {
      const pageId = action.payload.id;
      const newIcon = action.payload.icon;

      const page = state.list.find((p) => p.id === pageId);
      if (!page) {
        return;
      }
      page.icon = newIcon;
    },

    /* ---------------------------------------------- */
    /* Block Operations                               */
    /* ---------------------------------------------- */

    addBlock: timestamped<AddBlockPayload>((state, action) => {
      const activePage = state.list.find((p) => p.id === state.activePageId);
      if (!activePage) return;

      const { block } = action.payload;
      const insertBefore = "beforeId" in action.payload;
      const targetId =
        "beforeId" in action.payload
          ? action.payload.beforeId
          : action.payload.afterId;

      const index = activePage.blocks.findIndex((b) => b.id === targetId);

      if (index === -1) {
        // afterId: null, or the target is gone: add at the end
        activePage.blocks.push(block);
      } else {
        // splice(startIndex, deleteCount, ...itemsToInsert)
        activePage.blocks.splice(insertBefore ? index : index + 1, 0, block);
      }

      activePage.updatedAt = action.payload.now;
    }),

    updateBlock: timestamped<{
      id: string;
      content?: string;
      type?: BlockType;
      properties?: BlockProperties;
    }>((state, action) => {
      const activePage = state.list.find((p) => p.id === state.activePageId);
      if (!activePage) return;

      const { id, content, type, properties } = action.payload;
      const existingBlock = activePage.blocks.find((b) => b.id === id);
      if (!existingBlock) return;

      if (content !== undefined) {
        existingBlock.content = content;
      }
      if (type !== undefined) {
        existingBlock.type = type;
      }
      if (properties !== undefined) {
        existingBlock.properties = properties;
      }

      activePage.updatedAt = action.payload.now;
    }),

    deleteBlock: timestamped<{ id: string }>((state, action) => {
      const { id } = action.payload;
      const activePage = state.list.find((p) => p.id === state.activePageId);
      if (!activePage) return;

      const blockIndexToBeDeleted = activePage.blocks.findIndex(
        (b) => b.id === id,
      );
      if (blockIndexToBeDeleted === -1) return;
      activePage.blocks.splice(blockIndexToBeDeleted, 1);
      activePage.updatedAt = action.payload.now;
    }),

    /**
     * Join a block with the one above. The block itself survives, taking over
     * the upper block's text and type, because it's the one holding the caret:
     * its component can then update its own DOM text. An empty block above is
     * just removed, so this block keeps its type.
     */
    mergeWithPrevious: timestamped<{ id: string }>((state, action) => {
      const activePage = state.list.find((p) => p.id === state.activePageId);
      if (!activePage) return;

      const index = activePage.blocks.findIndex(
        (b) => b.id === action.payload.id,
      );
      const block = activePage.blocks[index];
      const previous = activePage.blocks[index - 1];
      // A divider has no text to join
      if (!block || !previous || previous.type === "divider") return;

      if (previous.content !== "") {
        block.content = previous.content + block.content;
        block.type = previous.type;
        block.properties = previous.properties;
      }

      activePage.blocks.splice(index - 1, 1);
      activePage.updatedAt = action.payload.now;
    }),

    moveBlock: timestamped<MoveBlockPayload>((state, action) => {
      const { activeId, overId } = action.payload;

      // Dropped on itself, Nothing to do — return early.
      if (activeId === overId) return;

      // Find the active page .
      const activePage = state.list.find((p) => p.id === state.activePageId);
      if (!activePage) return;

      const fromIndex = activePage.blocks.findIndex((b) => b.id === activeId);
      const toIndex = activePage.blocks.findIndex((b) => b.id === overId);

      if (fromIndex === -1 || toIndex === -1) return;

      const blockToMove = activePage.blocks[fromIndex];
      if (!blockToMove) return;

      // Read before removing: after the first splice, fromIndex points at a different block
      activePage.blocks.splice(fromIndex, 1);
      // "Take the target's slot": insert at toIndex, NOT toIndex + 1 (that's addBlock's "after" semantics)
      activePage.blocks.splice(toIndex, 0, blockToMove);

      // Update the page's updatedAt.
      activePage.updatedAt = action.payload.now;
    }),

    insertAIBlocks: timestamped<{
      pageId: string;
      blocks: Block[];
      afterId: string | null;
    }>((state, action) => {
      const { pageId, afterId, blocks } = action.payload;

      // Unlike the other block actions, this one runs long after the user asked
      // for it, so it targets a page by id, not whichever page is active now.
      const page = state.list.find((p) => p.id === pageId);
      if (!page) return;

      if (blocks.length === 0) return;

      if (afterId === null) {
        page.blocks.push(...blocks);
      } else {
        const index = page.blocks.findIndex((b) => b.id === afterId);

        if (index === -1) {
          page.blocks.push(...blocks);
        } else {
          // splice(startIndex, deleteCount, ...itemsToInsert)
          // at index + 1, delete nothing, insert our block
          page.blocks.splice(index + 1, 0, ...blocks);
        }
      }

      page.updatedAt = action.payload.now;
    }),

    /**
     * Put an /ai prompt back after its request failed. Like insertAIBlocks, it
     * runs late, so the page and the block may have changed: never overwrite
     * what the user did while waiting.
     */
    restorePrompt: timestamped<{
      pageId: string;
      blockId: string; // the block the prompt was typed in
      block: Block; // a new block holding the prompt
    }>((state, action) => {
      const { pageId, blockId, block } = action.payload;
      const page = state.list.find((p) => p.id === pageId);
      if (!page) return;

      const index = page.blocks.findIndex((b) => b.id === blockId);
      const original = page.blocks[index];

      if (!original) {
        page.blocks.push(block);
      } else if (original.content === "" && original.type !== "divider") {
        // Swap the block instead of setting its content: a mounted block doesn't
        // re-read its text from Redux, but a new id mounts a new one that does.
        page.blocks[index] = {
          ...block,
          type: original.type,
          properties: original.properties,
        };
      } else {
        page.blocks.splice(index + 1, 0, block);
      }

      page.updatedAt = action.payload.now;
    }),
  },
});

// Avoid circular imports
type PageRootState = { pages: PageState };

/**
 * Blocks are stored as nested inside pages.
 * This little helper extracts all the blocks from the active page
 */
export const selectActivePageBlocks = (state: PageRootState): Block[] => {
  const activePage = state.pages.list.find(
    (p) => p.id === state.pages.activePageId,
  );
  return activePage?.blocks ?? [];
};

export const selectPageIds = (state: PageRootState): string[] => {
  const pageIds = state.pages.list.map((p) => p.id);
  return pageIds;
};

export const {
  hydrate,
  createPage,
  deletePage,
  renamePage,
  setActivePage,
  setPageIcon,
  addBlock,
  updateBlock,
  deleteBlock,
  mergeWithPrevious,
  moveBlock,
  insertAIBlocks,
  restorePrompt,
} = pageSlice.actions;

export default pageSlice.reducer;
