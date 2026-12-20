import { createSlice } from "@reduxjs/toolkit";
import type { PayloadAction } from "@reduxjs/toolkit";

interface EditorState {
  focusedBlockId: string | null;
  focusCaretOffset: number | null; // Where to put the caret; null = at the end
}

const initialState: EditorState = {
  focusedBlockId: null,
  focusCaretOffset: null,
};

const editorSlice = createSlice({
  name: "editor",
  initialState,
  reducers: {
    setFocusedBlockId(state, action: PayloadAction<string | null>) {
      const newFocusedBlockId = action.payload;

      state.focusedBlockId = newFocusedBlockId;
      state.focusCaretOffset = null;
    },
    focusBlockAt(
      state,
      action: PayloadAction<{ id: string; caretOffset: number }>,
    ) {
      state.focusedBlockId = action.payload.id;
      state.focusCaretOffset = action.payload.caretOffset;
    },
    clearFocusedBlockId(state) {
      state.focusedBlockId = null;
      state.focusCaretOffset = null;
    },
  },
});

export const { setFocusedBlockId, focusBlockAt, clearFocusedBlockId } =
  editorSlice.actions;

export default editorSlice.reducer;
