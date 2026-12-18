import { createSlice, type PayloadAction } from "@reduxjs/toolkit";
import type { SlashCommand } from "../services/SlashParser";
import { generateAIBlocks } from "./aiThunks";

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
  slashMenuPosition: { top: number; left: number } | null;
  slashMenuBlockId: string | null; // which block owns the session
  slashMenuMode: "transform" | "insert";
  slashMenuStartIndex: number; // where the / sits in the block.content
  slashSelectedIndex: number; // which item is highlited
  slashConfirmRequest: SlashCommand | null;
  aiLoading: boolean;
  sidebarCollapsed: boolean;
  storageStatus: StorageStatus;
}

const initialState: UIState = {
  slashMenuOpen: false,
  slashMenuPosition: null,
  slashMenuBlockId: null,
  slashMenuMode: "insert",
  slashMenuStartIndex: 0,
  slashSelectedIndex: 0,
  slashConfirmRequest: null,
  aiLoading: false,
  sidebarCollapsed: false,
  storageStatus: "ok",
};

const uiSlice = createSlice({
  name: "ui",
  initialState,
  reducers: {
    openSlashMenu(
      state,
      action: PayloadAction<{
        blockId: string;
        position: { top: number; left: number };
        mode: "transform" | "insert";
        startIndex: number;
      }>,
    ) {
      const { blockId, position, mode, startIndex } = action.payload;
      state.slashMenuOpen = true;
      state.slashMenuPosition = position;
      state.slashMenuBlockId = blockId;
      state.slashMenuMode = mode;
      state.slashMenuStartIndex = startIndex;
      state.slashSelectedIndex = 0;
    },

    closeSlashMenu(state) {
      state.slashMenuOpen = initialState.slashMenuOpen;
      state.slashMenuPosition = initialState.slashMenuPosition;
      state.slashMenuBlockId = initialState.slashMenuBlockId;
      state.slashMenuMode = initialState.slashMenuMode;
      state.slashMenuStartIndex = initialState.slashMenuStartIndex;
      state.slashSelectedIndex = initialState.slashSelectedIndex;
      state.slashConfirmRequest = initialState.slashConfirmRequest;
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

    setAILoading(state, action: PayloadAction<boolean>) {
      state.aiLoading = action.payload;
    },

    toggleSidebar(state) {
      state.sidebarCollapsed = !state.sidebarCollapsed;
    },

    setStorageStatus(state, action: PayloadAction<StorageStatus>) {
      state.storageStatus = action.payload;
    },
  },
  extraReducers: (builder) => {
    builder
      .addCase(generateAIBlocks.pending, (state) => {
        state.aiLoading = true;
      })
      .addCase(generateAIBlocks.fulfilled, (state) => {
        state.aiLoading = false;
      })
      .addCase(generateAIBlocks.rejected, (state) => {
        state.aiLoading = false;
      });
  },
});

export const {
  openSlashMenu,
  closeSlashMenu,
  setSlashSelectedIndex,
  requestSlashConfirm,
  clearSlashConfirmRequest,
  setAILoading,
  toggleSidebar,
  setStorageStatus,
} = uiSlice.actions;

export default uiSlice.reducer;

type UIRootState = { ui: UIState };
export const selectCanEdit = (state: UIRootState): boolean =>
  canEdit(state.ui.storageStatus);
