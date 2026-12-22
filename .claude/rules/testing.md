---
paths:
  - "**/*.test.ts"
  - "**/*.test.tsx"
  - "vite.config.ts"
  - "e2e/**"
  - "playwright.config.ts"
---

# Testing

- **Vitest**, files next to the code, Node environment. Unit-test **pure functions**. Thin browser wrappers (download, clipboard, IndexedDB) are tested by hand or end to end.
- Table-driven `it.each`, with rows that **must change** and rows that **must NOT change** (the second kind catches over-eager logic).
- Current suite: 466 tests in `escape`, `ExportService`, `frontMatter`, `filename`, `displayTitle`, `menuPlacement`, `theme`, `storageStatus`, `errorMessage`, `pasteText`, `blockFocus`, `blockText`, `enterKey`, `blockMove`, `codeLanguages`, `debounce`, `BlockEngine`, `pageSlice` (`addBlock`, `moveBlock`, `insertAIBlocks`, `deletePage`, `mergeWithPrevious`, `restorePrompt`, `createPage`, timestamps), `SlashParser` (slash session, `/ai` prompt rules, `filterCommands`), `GeminiProvider` (model check, error kinds), `AIService` (retries, time limits, with a fake provider), `blockValidator`, the `/api/generate` route, `uiSlice` (slash query and highlight), `aiThunks` and `AIClient` (with a stubbed `fetch`).
- Route tests live in `server/` (`generateRoute.test.ts`), not `api/`: every file in `api/` becomes a public URL.
- Fake timers don't control `AbortSignal.timeout`: pass tiny real limits instead (see `AIService.test.ts`).
- To test a thunk, build a small store from the reducers (see `aiThunks.test.ts`). Don't import `store/index.ts`: its persistence middleware needs a browser.
- `debounce` calls `window.setTimeout`, and Node has no `window`: use `vi.stubGlobal("window", globalThis)` with fake timers (see `debounce.test.ts`).
- **Prove a new test can fail.** Break the code on purpose in a throwaway copy, not in the repo (a running dev server would load it into real notes), and check that the test notices.
- Roy is new to automated testing. When adding tests, explain what each one protects against.

## Browser tests (Playwright)

- They live in `e2e/` and end in `.e2e.ts`, so Vitest doesn't pick them up. First time on a machine: `npx playwright install chromium`.
- `npm run test:e2e` builds the app and serves it on :4173. It never reuses a running server, which could serve an old build. Each test gets an empty browser profile, so no real notes are involved.
- **Never wait a fixed time.** To wait for a save, poll `savedNotes(page)` until the text is there. Reloading earlier races the 500 ms save delay.
- **To prove nothing was saved, move the clock.** Call `page.clock.install()` before the page loads, then `fastForward(1000)` past the save delay and read the disk. Checking earlier passes even when the bug is back.
- `breakStorage.ts` makes the browser's own IndexedDB calls throw, so the app needs no test-only switch. `savedNotes` uses `getAll` because `breakLoading` breaks `get`.
- Retries are off on purpose: a test that passes on the second try is hiding a timing bug. A failed test leaves a trace in `test-results/` (on CI, in the `playwright-traces` artifact); open it with `npx playwright show-trace <trace.zip>`.
- Find elements by role and name. Blocks are the exception: they have no accessible name (see the backlog), so use `blocksIn(page)`.
- `note.ts` holds the helpers. `expectBlocks(page, [["todo [x]", "buy milk"]])` checks the type and exact text of every block, on disk **and** on the screen: the browser owns the text while typing, so a bug can change one and not the other.
- `toHaveText()` ignores extra spaces. Compare `innerText` when spaces matter (`expectBlocks` does).
- Tests run in parallel, also within one file, so a test must never rely on another one.
- **During a drag, wait for the order on the screen to change** before the next step (`expectOnScreen` in `moving.e2e.ts`). It skips the empty copy the library puts in the block's place (`[data-dnd-placeholder]`).
- **No test calls Gemini.** `holdReply` in `ai.e2e.ts` answers `/api/generate` in the page, and waits until the test says so, which leaves time to look at the loading state. The server has its own unit tests.
- **The clipboard is private only without a window.** Headless Chromium keeps its own clipboard, but `--headed` or `--debug` uses the real one, so the paste and copy tests would replace what is on it. Copied text can come back with `\r\n` on Windows.
- To prove one can fail, run the throwaway copy on another port (change it in `playwright.config.ts`).

## Scenarios (Phase 10 plan, all written)

Unit and integration tests are done. `isProviderName` has no test of its own: the `/api/generate` route test already fails if it accepts anything.

**E2E (Playwright)**
1. ~~Type → reload → content persists.~~ ✅ `persistence.e2e.ts`
2. ~~`/` → heading → block transforms.~~ ✅ `slashMenu.e2e.ts`
3. ~~`/ai` → loading → blocks appear after the trigger; only the prompt is sent; a failure gives the prompt back; a prompt that is too long is never sent.~~ ✅ `ai.e2e.ts`
4. ~~Drag → order survives reload; Escape mid-drag changes nothing.~~ ✅ `moving.e2e.ts`
5. ~~Keyboard drag: Tab → Space → Arrow → Space.~~ ✅ `moving.e2e.ts`
6. ~~Export: file name and content, and the copy button.~~ ✅ `export.e2e.ts`
7. ~~**Persistence safety:** a second tab is read-only and never writes; a save failure shows the banner and recovers; a load failure never overwrites stored notes.~~ ✅ `persistence.e2e.ts`
8. ~~**Slash menu and whitespace**~~ ✅ `slashMenu.e2e.ts`, `typing.e2e.ts`:
   - `/h1` + Enter before, inside and after text, with and without a trailing space → the text is intact;
   - a mouse resting over the menu doesn't change the highlight while typing;
   - double and trailing spaces survive reload → edit → reload;
   - clearing a block brings the placeholder back, and undo/redo still work.
9. ~~**Paste**~~ ✅ `paste.e2e.ts` (dropping rich text with the mouse is still checked by hand):
   - rich HTML pasted → only text, and the block's `innerText` equals the saved content;
   - `/h1` opens the menu after a rich multi-line paste;
   - text ending in a newline → no extra blank lines; pasted `<b>x</b>` shows literally;
   - paste over a selection, undo, redo.

10. ~~**Phase 9**~~ ✅ `details.e2e.ts`, `moving.e2e.ts`:
   - a checked to-do and a code language survive reload;
   - Alt+Up/Down keeps the caret, stops at both ends, and follows the block on a long page;
   - the caret returns after a drop and after an Escape;
   - a long title wraps and refuses line breaks.
11. ~~**Enter in to-dos and code**~~ ✅ `typing.e2e.ts`, `slashMenu.e2e.ts` (undo and redo of lines in code are still checked by hand):
   - Enter at the start, middle and end of a checked to-do; on an empty one it becomes a paragraph;
   - in code: Enter adds a line, `/ai cats` + Enter sends nothing, `cd /` + Enter keeps the `/`;
   - Ctrl+Enter from the middle of code leaves it whole; `/h2` in an empty code block changes its type.
12. ~~**Icons and link preview:** every image named in `index.html` exists, at the size the page states.~~ ✅ `pageHead.e2e.ts`

**Still checked by hand:** the firewall's rate limit, the real link preview card and one real `/ai` request (all three on the live site; `vercel dev` can work when the live site doesn't, see C5), a touch drag, dropping rich text with the mouse, a drop in place, a drag with reduced motion, undo of lines in code, a real input method (IME) and a screen reader.

**CI (done):** `.github/workflows/ci.yml` runs lint, `test:run` and `build` on every pull request and on `main`. `main` requires the check by its job name, `Lint, test, build`: rename the job and the ruleset must change too, or every PR waits forever. Playwright has its own job, `Browser tests`, because it's slower. The ruleset requires it by that name too.

**Targets:** >80% coverage on services, >60% overall; 0 ESLint errors; 0 TS errors.
