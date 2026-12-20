# Kiroku backlog

Work in this order, one group per branch. Move finished items to **Done** with the commit or branch. IDs come from the Oct 2026 code audit (H6, M9 and L8 were added in Dec 2026); severity: 🔴 data loss / money, 🟠 visibly broken, 🟡 medium, ⚪ low.

## 1. Persistence safety ✅ (merged to `main`)

See **Done** below.

## 2. Editor correctness (branch `fix/editor-correctness`)

Reproduce each one in a browser before fixing. (H6 turned out to behave differently from its description, so this step is worth it.)

| ID | Sev | Problem | Where | Fix direction |
|---|---|---|---|---|
| — | ⚪ | `createPage` reducer is impure (`createBlankPage()` → `nanoid`/`Date.now`) | `pageSlice.ts` | `prepare` callback |
| —  | ⚪  | Block reducers (`addBlock`, `updateBlock`, `deleteBlock`, `mergeWithPrevious`, `moveBlock`, `insertAIBlocks`) call `Date.now()`                                                                           | `pageSlice.ts`               | Stamp `now` in a `prepare` callback; the reducer copies `action.payload.now`                   |

## 3. AI pipeline hardening

| ID | Sev | Problem | Fix direction |
|---|---|---|---|
| H4 | 🟠 | `gemini-2.5-flash` deprecated | Change `GEMINI_URL` to a current model; re-check output quality |
| M1 | 🟡 | A failed request loses the user's prompt | Restore the text in the `catch` |
| M10 | 🟡 | Typing `/ai topic ` in front of existing text sends that text to Gemini as part of the prompt, then clears the block. Found by reading `parseSlashInput`: reproduce first | Decide what counts as the prompt (e.g. text up to the caret) and keep the rest |
| M3 | 🟡 | No timeouts | `AbortSignal.timeout` on both fetches; bound total time below the function limit |
| M4 | 🟡 | Retries 400/401/403 and hammers 429 | Retry only network/5xx/parse/validation errors |
| L3 | ⚪ | Validator: no 50-block cap, no content length cap, divider content not forced empty | Enforce in `validateBlocks` |
| L4 | ⚪ | `intent.properties` dropped; `aiGenerated` never set | Pass properties through; mark AI blocks |

## 4. UI fixes

| ID | Sev | Problem |
|---|---|---|
| H5 | 🟠 | Layout breaks on mobile (`w-64` sidebar + `px-16`); collapsible sidebar (`sidebarCollapsed` already exists, unused) |
| M7 | 🟡 | An empty page title gives an invisible sidebar row; fall back to "Untitled" |
| L9 | ⚪ | The AI loading cat shows on every page while generating, not just the page that asked |
| L1 | ⚪ | Slash menu: stays open after a keyboard page switch; Enter on "No results" does nothing; no flip at the viewport bottom; detaches on scroll |

## 5. Housekeeping

| ID | Problem |
|---|---|
| L5 | 4 `react-hooks/exhaustive-deps` warnings (TextBlock ×2, useBlockFocus, useSlashConfirm): fix or deliberately suppress with a reason |
| L6 | Accessibility: combobox without `aria-controls`/`aria-activedescendant`; no `aria-live` on the AI loader; `prefers-reduced-motion` ignored; title input unlabeled; emoji-only delete button |
| L7 | Dead code: `axios` dependency, `setAILoading`, `setPageIcon` (no UI), unused CSS cat animations, stale tracked `tsconfig.server.tsbuildinfo` |
| — | Consider `@typescript-eslint/no-floating-promises` (would have caught C4) |
| — | `tsconfig.server.json` lacks `noUncheckedIndexedAccess`/`noUnused*`: align with the app config |

## 6. Before deploying

| ID | Sev | Item |
|---|---|---|
| C1 | 🔴 | Rate limit (per IP, needs shared storage such as Upstash/Vercel KV, since functions are stateless) + prompt length cap on `/api/generate` |
| — | | `/favicon.svg` 404s (file deleted); title `kiroku`; no meta/Open Graph tags |
| — | | `GEMINI_API_KEY` only in Vercel **Development**: add to Production. `vercel.json` disables git deploys: decide the deploy flow |
| — | | README: live link + demo GIF |

## Phase 9: Polish (after the groups above)

Dedicated `TodoBlock` (checkbox toggles `checked`) and `CodeBlock` (monospace, `language`) · keyboard block move (Alt+↑/↓) · `React.memo` on block rows (measure first) · loading/empty states · optional caret restore after drag · resize the 1024px mascot image · app-level undo/redo (Ctrl+Z can't reverse a split, merge, delete or move: the browser only records edits inside one block) · virtualise the block list for 100+ blocks.

## Phase 10: Tests, CI, deploy

See `.claude/rules/testing.md`.

## Later

V2 Markdown import (design in `.claude/rules/markdown-export.md`) · V2 arrow keys between blocks (today the caret stops at a block's edge, since each block is its own `contentEditable`; plan: Left/Right at the ends of the text, Up/Down on the first/last *visible* line keeping the horizontal position, dividers selected on the way) · streaming + cancellation · LLM eval harness · Next.js App Router + Vercel AI SDK · local RAG (Transformers.js + IndexedDB) · cloud sync (notes are tied to one browser today) · desktop app (Tauri) idea.

## Known, accepted

- Out-of-order save results can show a stale `save-failed` banner (self-heals on the next edit).
- The caret is lost after a pointer drag.
- A read-only (`other-tab`) tab needs a manual Reload after the writer closes.

## Done

| ID | What | Commit |
|---|---|---|
| C2 | Load failure no longer overwrites stored notes (fail safe) | `fix(storage): fail safe when IndexedDB load fails` |
| C4 | Save failures surface in a banner and recover automatically | `fix(storage): surface save failures and recover automatically` |
| M8 | One cached IndexedDB connection | `perf(storage): reuse one IndexedDB connection` |
| C3 | Only one writer tab (Web Locks); other tabs read-only | `fix(storage): allow only one writer tab` |
| H1 | AI blocks land on the page that asked; if it was deleted, they're dropped with a toast | `fix(ai): insert blocks on the page that asked for them` |
| — | AI error toasts show the real message (`.unwrap()` throws a plain object, so `instanceof Error` was always false) | `fix(ai): show real error message in toast` |
| M2 | Non-JSON replies, malformed replies and network failures give a readable toast | `fix(ai): give readable errors for unexpected responses` |
| — | Double and trailing spaces survive a reload (`white-space: pre-wrap`) | `fix(editor): preserve whitespace in blocks` |
| H6 | Slash menu follows the caret. Before: without a trailing space in the block, it only opened at the end; with one, it opened anywhere and Enter could cut text (`/h1` before `good morning␣` → `/h1good morni`) | `fix(editor): track the slash command by caret position` |
| M9 | Highlight resets when the query changes; a resting mouse no longer steals it | `fix(editor): reset slash selection when the query changes` |
| M6 | The placeholder returns after a block is cleared | `fix(editor): restore the placeholder after clearing a block` |
| H2 | Blocks hold plain text only (`contentEditable="plaintext-only"`). Before: formatting from a paste, a drop or Ctrl+B was shown but lost on reload, and `/` stopped working after a rich paste | `fix(editor): keep blocks plain text` |
| — | Pasting text that ends in a newline no longer adds blank lines | `fix(editor): drop trailing newlines when pasting` |
| H3, L2 | Dividers can be selected and deleted, and deleting a block always leaves focus somewhere. Before: the caret vanished after Backspace below a divider or in the first block, and a page with only a divider couldn't be typed in | `fix(editor): make dividers selectable and keep focus after a delete` |
| L8 | Enter splits a block at the caret; Backspace at the start merges it with the one above. Before: Enter always added an empty block below, and that Backspace did nothing | `feat(editor): split a block at the caret on Enter`, `feat(editor): merge with the block above on Backspace` |
| M5 | Keys pressed while composing text (Japanese, Chinese, Korean) are left to the input method. Before: the Enter that accepts a word split the block or ran a slash command. Tested with simulated events only, not a real IME | `fix(editor): ignore keys while text is being composed` |
| — | Line endings normalised to LF | `chore: normalize line endings to LF via .gitattributes` |
