import { createSlice, type PayloadAction } from "@reduxjs/toolkit";
import type { SlashCommand } from "../services/SlashParser";
import type { MenuPlacement } from "../utils/menuPlacement";
import { generateAIBlocks } from "./aiThunks";
import { createPage, deletePage, setActivePage } from "./pageSlice";

/**
 * Health of local persistence for this tab.
 * - ok          normal
 * - load-failed couldn't read IndexedDB: disk contents unknown, so never write
 * - save-failed last write failed: disk holds the previous snapshot, keep retrying
 * - other-tab   another tab is the writer (see tabLock.ts): read-only, never write
 */
export type StorageStatus = "ok" | "load-failed" | "save-failed" | "other-tab";

/** May this tab write to IndexedDB? */
export const canPersist = (status: StorageStatus): boolean =>
  status === "ok" || status === "save-failed";

/** May the user edit in this tab? Load-failed still allows scratch editing. */
export const canEdit = (status: StorageStatus): boolean =>
  status !== "other-tab";

interface UIState {
  slashMenuOpen: boolean;
  slashMenuPosition: MenuPlacement | null; // relative to the editor column
  slashMenuBlockId: string | null; // which block owns the session
  slashMenuStartIndex: number; // where the / sits in the block.content
  slashMenuQuery: string; // text between the / and the caret. Stored because Redux can't see the caret
  slashSelectedIndex: number; // which item is highlited
  slashConfirmRequest: SlashCommand | null;
  aiPageId: string | null; // the page waiting for an /ai reply; null = none
  aiAfterId: string | null; // the block the reply goes below. It may be deleted meanwhile
  sidebarCollapsed: boolean;
  storageStatus: StorageStatus;
}

const initialState: UIState = {
  slashMenuOpen: false,
  slashMenuPosition: null,
  slashMenuBlockId: null,
  slashMenuStartIndex: 0,
  slashMenuQuery: "",
  slashSelectedIndex: 0,
  slashConfirmRequest: null,
  aiPageId: null,
  aiAfterId: null,
  sidebarCollapsed: false,
  storageStatus: "ok",
};

const resetSlashMenu = (state: UIState): void => {
  state.slashMenuOpen = initialState.slashMenuOpen;
  state.slashMenuPosition = initialState.slashMenuPosition;
  state.slashMenuBlockId = initialState.slashMenuBlockId;
  state.slashMenuStartIndex = initialState.slashMenuStartIndex;
  state.slashMenuQuery = initialState.slashMenuQuery;
  state.slashSelectedIndex = initialState.slashSelectedIndex;
  state.slashConfirmRequest = initialState.slashConfirmRequest;
};

const uiSlice = createSlice({
  name: "ui",
  initialState,
  reducers: {
    openSlashMenu(
      state,
      action: PayloadAction<{
        blockId: string;
        position: MenuPlacement;
        startIndex: number;
      }>,
    ) {
      const { blockId, position, startIndex } = action.payload;
      state.slashMenuOpen = true;
      state.slashMenuPosition = position;
      state.slashMenuBlockId = blockId;
      state.slashMenuStartIndex = startIndex;
      state.slashMenuQuery = "";
      state.slashSelectedIndex = 0;
    },

    setSlashQuery(state, action: PayloadAction<string>) {
      if (action.payload === state.slashMenuQuery) return;
      state.slashMenuQuery = action.payload;
      // A new query means a new list, so the old index may point at another item
      // or past the end.
      state.slashSelectedIndex = 0;
    },

    closeSlashMenu(state) {
      resetSlashMenu(state);
    },

    setSlashSelectedIndex(state, action: PayloadAction<number>) {
      state.slashSelectedIndex = action.payload;
    },

    requestSlashConfirm(state, action: PayloadAction<SlashCommand>) {
      state.slashConfirmRequest = action.payload;
    },

    clearSlashConfirmRequest(state) {
      state.slashConfirmRequest = initialState.slashConfirmRequest;
    },

    toggleSidebar(state) {
      state.sidebarCollapsed = !state.sidebarCollapsed;
    },

    setSidebarCollapsed(state, action: PayloadAction<boolean>) {
      state.sidebarCollapsed = action.payload;
    },

    setStorageStatus(state, action: PayloadAction<StorageStatus>) {
      state.storageStatus = action.payload;
    },
  },
  extraReducers: (builder) => {
    builder
      // The menu belongs to a block on the page being left. Handled here, not
      // where pages are switched, so no way of switching can forget it.
      .addCase(setActivePage, resetSlashMenu)
      .addCase(createPage, resetSlashMenu)
      .addCase(deletePage, resetSlashMenu)
      .addCase(generateAIBlocks.pending, (state, action) => {
        state.aiPageId = action.meta.arg.pageId;
        state.aiAfterId = action.meta.arg.afterId;
      })
      .addCase(generateAIBlocks.fulfilled, (state) => {
        state.aiPageId = null;
        state.aiAfterId = null;
      })
      .addCase(generateAIBlocks.rejected, (state) => {
        state.aiPageId = null;
        state.aiAfterId = null;
      });
  },
});

export const {
  openSlashMenu,
  closeSlashMenu,
  setSlashQuery,
  setSlashSelectedIndex,
  requestSlashConfirm,
  clearSlashConfirmRequest,
  toggleSidebar,
  setSidebarCollapsed,
  setStorageStatus,
} = uiSlice.actions;

export default uiSlice.reducer;

type UIRootState = { ui: UIState };
export const selectCanEdit = (state: UIRootState): boolean =>
  canEdit(state.ui.storageStatus);
