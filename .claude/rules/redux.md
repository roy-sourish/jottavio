---
paths:
  - "src/store/**"
---

# Redux store

## Slices

| Slice | Holds | Actions |
|---|---|---|
| `pages` | page list, `activePageId`, **all blocks** | `hydrate` `createPage` `deletePage` `renamePage` `setActivePage` `addBlock({afterId, block})` (or `beforeId`) `updateBlock({id, content?, type?, properties?})` `deleteBlock({id})` `mergeWithPrevious({id})` `moveBlock({activeId, overId})` `insertAIBlocks({pageId, blocks, afterId})` `restorePrompt({pageId, blockId, block})` |
| `editor` | `focusedBlockId`, `focusCaretOffset` (`null` = end) | `setFocusedBlockId` `focusBlockAt({id, caretOffset})` `clearFocusedBlockId` |
| `ui` | slash menu state, `aiPageId` (the page waiting for `/ai`, `null` = none), `aiAfterId` (the block the reply goes below), `sidebarCollapsed`, `storageStatus` | `openSlashMenu` `closeSlashMenu` `setSlashQuery` `setSlashSelectedIndex` `requestSlashConfirm` `clearSlashConfirmRequest` `toggleSidebar` `setSidebarCollapsed` `setStorageStatus` (+ `generateAIBlocks` pending/fulfilled/rejected; `setActivePage`/`createPage`/`deletePage` close the slash menu) |

- **Selectors:** `selectActivePageBlocks`, `selectPageIds` (Sidebar uses `shallowEqual`), `selectCanEdit`.
- **Thunk:** `generateAIBlocks({ prompt, provider, pageId, afterId })` in `aiThunks.ts`.
- **Block operations act on the *active* page, except `insertAIBlocks` and `restorePrompt`,** which take a `pageId`. They run long after the user asked, when another page may be active (defect H1). Any future action dispatched after an `await` needs the same treatment.

## Rules

- Reducers are pure. Mint blocks (`nanoid`, `Date.now`) in thunks/factories and dispatch finished objects. `createPage` builds its page in a `prepare` callback, which runs before the reducer.
- **Wrap any new block reducer in `timestamped<Payload>(...)`** and set `updatedAt = action.payload.now`. Callers don't pass `now`; the helper adds it.
- **`moveBlock` = "take the target's slot".** Read the moving block *before* the first splice, remove it, then insert at `toIndex`, **not** `toIndex + 1` (that is `addBlock`'s "after" behaviour). Moving to the end hides the bug because `splice` clamps the index, so always test a move into the middle.
- **`aiPageId` and `aiAfterId` are set and cleared together,** in the thunk's pending, fulfilled and rejected cases. The asking block may be deleted meanwhile, so check it still exists.
- Ids, not indexes, in every action payload.
- **State that belongs to a page or block must say which one.** `aiLoading: boolean` couldn't, so every page showed the loader (L9).

## Circular-dependency traps (both already hit; don't reintroduce)

1. **`RootState` derives from `rootReducer`**, not `typeof store.getState`. The middleware is typed `Middleware<unknown, RootState>`. Deriving from the store closes a type cycle and collapses `RootState` to `any`.
2. **`createAppAsyncThunk` lives in `store/appThunk.ts`**, a leaf module that only `import type`s back. `index.ts → uiSlice → aiThunks → index.ts` was a runtime cycle (`Cannot access 'uiReducer' before initialization`).

## Async thunk gotchas

- `getState()` after an `await` returns the *new* state. Read anything that describes the original request before the first `await`.
- `.unwrap()` throws a **plain object**, not an `Error`, so `instanceof Error` is false. Use `getErrorMessage(error, fallback)` from `utils/errorMessage.ts`.
- `.unwrap()` without `await` catches nothing; the handler must be `async`.
- Call `e.preventDefault()` before the first `await` in an event handler.
- The thunk's `rejected` case only clears `aiPageId` and `aiAfterId`. The **component** catches the error and toasts.
