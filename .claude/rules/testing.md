---
paths:
  - "**/*.test.ts"
  - "**/*.test.tsx"
  - "vite.config.ts"
---

# Testing

- **Vitest**, files next to the code, Node environment. Unit-test **pure functions**. Thin browser wrappers (download, clipboard, IndexedDB) are tested by hand or end to end.
- Table-driven `it.each`, with rows that **must change** and rows that **must NOT change** (the second kind catches over-eager logic).
- Current suite: 458 tests in `escape`, `ExportService`, `frontMatter`, `filename`, `storageStatus`, `errorMessage`, `pasteText`, `blockFocus`, `blockText`, `enterKey`, `blockMove`, `codeLanguages`, `debounce`, `BlockEngine`, `pageSlice` (`addBlock`, `moveBlock`, `insertAIBlocks`, `deletePage`, `mergeWithPrevious`, `restorePrompt`, `createPage`, timestamps), `SlashParser` (slash session, `/ai` prompt rules, `filterCommands`), `GeminiProvider` (model check, error kinds), `AIService` (retries, time limits, with a fake provider), `blockValidator`, the `/api/generate` route, `uiSlice` (slash query and highlight), `aiThunks` and `AIClient` (with a stubbed `fetch`).
- Route tests live in `server/` (`generateRoute.test.ts`), not `api/`: every file in `api/` becomes a public URL.
- Fake timers don't control `AbortSignal.timeout`: pass tiny real limits instead (see `AIService.test.ts`).
- To test a thunk, build a small store from the reducers (see `aiThunks.test.ts`). Don't import `store/index.ts`: its persistence middleware needs a browser.
- `debounce` calls `window.setTimeout`, and Node has no `window`: use `vi.stubGlobal("window", globalThis)` with fake timers (see `debounce.test.ts`).
- **Prove a new test can fail.** Break the code on purpose in a throwaway copy, not in the repo (a running dev server would load it into real notes), and check that the test notices.
- Roy is new to automated testing. When adding tests, explain what each one protects against.

## Still to write (Phase 10 plan)

Unit and integration tests are done. `isProviderName` has no test of its own: the `/api/generate` route test already fails if it accepts anything.

**E2E (Playwright)**
1. Type → reload → content persists.
2. `/` → heading → block transforms.
3. `/ai` → loading → blocks appear after the trigger.
4. Drag → order survives reload; Escape mid-drag changes nothing.
5. Keyboard drag: Tab → Space → Arrow → Space.
6. Export file content.
7. **Persistence safety:**
   - a second tab is read-only and never writes;
   - a save failure shows the banner and recovers;
   - a load failure never overwrites stored notes.

   This scenario was verified by hand-run Playwright in Dec 2026. Port it into the suite.
8. **Slash menu and whitespace** (checked by hand in Dec 2026; these need a real browser):
   - `/h1` + Enter before, inside and after text, with and without a trailing space → the text is intact;
   - a mouse resting over the menu doesn't change the highlight while typing;
   - double and trailing spaces survive reload → edit → reload;
   - clearing a block brings the placeholder back, and undo/redo still work.
9. **Paste** (checked by hand in Dec 2026; needs a real browser and clipboard):
   - rich HTML pasted or dropped → only text, and the block's `innerText` equals the saved content;
   - `/h1` opens the menu after a rich multi-line paste;
   - text ending in a newline → no extra blank lines; pasted `<b>x</b>` shows literally;
   - paste over a selection, undo, redo, reload.

10. **Phase 9** (checked by hand-run Playwright in Dec 2026):
   - a checked to-do and a code language survive reload;
   - Alt+Up/Down keeps the caret, stops at both ends, and follows the block on a long page;
   - the caret returns after a drop, an Escape and a drop in place, with and without reduced motion;
   - a touch drag reorders blocks; a long title wraps and refuses line breaks.
11. **Enter in to-dos and code** (checked by hand in Dec 2026):
   - Enter at the start, middle and end of a checked to-do; on an empty one it becomes a paragraph;
   - in code: Enter on an empty block, undo/redo, `/ai cats` + Enter sends nothing, `cd /` + Enter keeps the `/`;
   - Ctrl+Enter from the middle of code leaves it whole; `/h2` in an empty code block changes its type.

**CI (done):** `.github/workflows/ci.yml` runs lint, `test:run` and `build` on every pull request and on `main`. `main` requires the check by its job name, `Lint, test, build`: rename the job and the ruleset must change too, or every PR waits forever. Give Playwright its own job, because it's slow.

**Targets:** >80% coverage on services, >60% overall; 0 ESLint errors; 0 TS errors.
