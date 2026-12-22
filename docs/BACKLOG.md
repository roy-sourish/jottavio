# Jottavio backlog

**Order to V1** (decided Dec 2026: finish the app, then deploy once):

1. ~~`npm audit` fixes~~ ✅ (branch `chore/dependency-updates`)
2. ~~CI~~ ✅ (branch `ci/github-actions`): lint, tests and build on every pull request and on `main`, moved up from Phase 10 so it checks everything after it
3. ~~UI redesign~~ ✅ (merged to `main`), before the polish and the E2E tests so neither is done twice
4. ~~Phase 9: polish~~ ✅ (merged to `main`), then ~~Enter in to-dos and code blocks~~ ✅ (merged to `main`), before the E2E tests so they don't lock in the old behaviour
5. ~~Phase 10: tests~~ ✅ (merged to `main`)
6. ~~Group 6: what had to be ready before the API was public~~ ✅ (merged to `main`)
7. ~~Deploy~~ ✅ (live at https://jottavio.vercel.app/ since 22 Dec 2026), then ~~the README GIF~~ ✅

One group per branch. Move finished items to **Done** with the commit or branch. IDs come from the Oct 2026 code audit (H6, M9 and L8 were added in Dec 2026); severity: 🔴 data loss / money, 🟠 visibly broken, 🟡 medium, ⚪ low.

## 1. Persistence safety ✅ (merged to `main`)

See **Done** below.

## 2. Editor correctness ✅ (merged to `main`)

See **Done** below. Lesson for the next groups: reproduce each defect in a browser before fixing it. Several behaved differently from their description.

## 3. AI pipeline hardening ✅ (merged to `main`)

See **Done** below. C1 (rate limit and prompt length cap) was done in group 6.

## 4. UI fixes ✅ (merged to `main`)

See **Done** below.

## 5. Housekeeping ✅ (merged to `main`)

See **Done** below. Still to check by hand: the slash menu with a real screen reader (Narrator), and the app with Windows' "Animation effects" off.

## 6. Deploy

| ID | Sev | Item |
|---|---|---|
| — | 🟡 | The length of Gemini's reply has no token limit, and with billing on, output costs more than input. Before turning billing on: set a reply limit, and a monthly spend cap in AI Studio |

## UI redesign ✅ (merged to `main`)

See **Done** below.

## Phase 9: Polish ✅ (merged to `main`)

See **Done** below.

## Phase 10: Tests

One PR each. The scenarios are listed in `.claude/rules/testing.md`.

1. ~~Unit gaps~~ ✅ (merged to `main`)
2. ~~Playwright setup: one test (type, reload, the text is still there) and its own CI job~~ ✅ (merged to `main`)
3. ~~Persistence safety: C2, C3 and C4 can't come back unnoticed~~ ✅ (merged to `main`)
4. The other browser scenarios, in three PRs:
   - ~~Typing: slash menu, spaces, clearing a block, Enter in to-dos and code~~ ✅ (merged to `main`)
   - ~~Content in and out: `/ai` with a fake reply, paste, export~~ ✅ (merged to `main`)
   - ~~Moving blocks: mouse and keyboard drag, Alt+Up/Down, plus to-do tick, code language and long title~~ ✅ (merged to `main`)

## Accessibility

| ID | Sev | Item |
|---|---|---|
| — | 🟡 | Blocks have no accessible name, so a screen reader announces each one only as a "combobox". Found while writing the browser tests, which have to find blocks by `data-block-id` for the same reason |

## Later

V2 let users bring their own API key, or use OpenCode, for `/ai`. Today every visitor shares one free Gemini quota of about 15 to 20 requests a day, which is why there is no daily limit per visitor. To decide: where the key is kept, and whether requests still go through our server · V2 Markdown import (design in `.claude/rules/markdown-export.md`) · V2 arrow keys between blocks (today the caret stops at a block's edge, since each block is its own `contentEditable`; plan: Left/Right at the ends of the text, Up/Down on the first/last *visible* line keeping the horizontal position, dividers selected on the way) · V2 virtualised block list (not needed yet: see "Performance" in `DECISIONS.md`) · V2 app-level undo/redo (Ctrl+Z can't reverse a split, merge, delete or move: the browser only records edits inside one block) · streaming + cancellation · LLM eval harness · Next.js App Router + Vercel AI SDK · local RAG (Transformers.js + IndexedDB) · cloud sync (notes are tied to one browser today) · desktop app (Tauri) idea.

## Known, accepted

- Out-of-order save results can show a stale `save-failed` banner (self-heals on the next edit).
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
| — | Page and block reducers are pure: ids and timestamps are made in `prepare` callbacks | `refactor(store): make createPage a pure reducer`, `refactor(store): read the clock outside the block reducers` |
| H4 | `/ai` names the model that answers it (`gemini-3.5-flash-lite`) and logs a warning if another one replies. Before: Google had retired `gemini-2.5-flash` and was silently rerouting our requests | `fix(ai): replace the retired Gemini model` |
| M1 | A failed `/ai` request puts the prompt back, on the page that asked, without overwriting anything typed while waiting. Before: the prompt was gone, and Ctrl+Z couldn't bring it back | `fix(ai): restore the prompt when a request fails` |
| M10 | Only the text before the caret is the `/ai` prompt; the rest stays in the block. Before: a note after the prompt was sent to Gemini too, and was lost when the request succeeded | `fix(ai): send only the text before the caret` |
| M4 | Only failures a retry can fix are retried; usage limits and timeouts get their own message. Before: a bad key or a 429 was tried three times | `fix(ai): retry only errors a retry can fix` |
| M3 | `/ai` gives up after 30 s (35 s if our server never answers) and puts the prompt back. Before: it could wait forever | `fix(ai): give up on slow requests` |
| L3 | Replies over 50 blocks or 10,000 characters in a block are rejected and retried; text in a divider is dropped | `fix(ai): enforce limits on the model's reply` |
| L4 | AI code blocks keep their language, so Markdown export names it; AI blocks are marked `aiGenerated` (not shown yet) | `feat(ai): keep code languages and mark AI blocks` |
| M7 | A page without a title shows as "Untitled" in the sidebar, and long titles are cut. Before: an empty title gave a row with no width that couldn't be clicked, and a long one ran over the editor | `fix(sidebar): show "Untitled" for pages without a title` |
| H5 | The sidebar can be collapsed, slides over the editor below 768px, and scrolls. Before: a 375px screen left 0px for text, and with many pages "+ New Page" couldn't be reached | `fix(layout): make the sidebar collapsible and usable on phones` |
| L9 | The loading cat and the drag lock apply only to the page that asked. A second `/ai` while one is running keeps its prompt and shows a toast | `fix(ai): show the loading cat only on the page that asked` |
| L1 | Slash menu: closes on a page change or Tab, opens above the line near the bottom, scrolls with the text, and Enter on "No results" is a normal Enter. Before: a command clicked after a keyboard page switch ran later, on the old page | `fix(editor): keep the slash menu attached to its block` |
| L5 | No lint warnings left, and `exhaustive-deps` is now an error. One is suppressed with a reason: obeying it would move the caret to the start on every keystroke | `fix(editor): resolve the hook dependency warnings` |
| L6 | Screen readers are told which slash menu item is highlighted and when the AI is loading; the title and delete buttons have clear labels; the cat respects reduced motion; on phones, Tab no longer reaches the page behind the open sidebar | `fix(a11y): close the gaps for screen readers, keyboards and motion` |
| L7 | Removed `axios`, `setPageIcon`, the unused cat animations, `public/cat.png` (1.4 MB) and the tracked `tsconfig.server.tsbuildinfo` | `chore: remove dead code and unused files` |
| — | A promise nobody awaits or catches is a lint error (it flags the code behind C4) | `chore(lint): enable no-floating-promises` |
| — | Server code is checked as strictly as browser code, and can't use `window` or `document` | `chore(server): check server code as strictly as browser code` |
| — | 20 known vulnerabilities in outdated packages, mainly the Vite dev server; `npm audit` now reports 0 | `chore(deps): fix the npm audit warnings` |
| — | Lint, tests and build run on a clean Linux machine for every pull request, and `main` refuses a merge until they pass. Before: they only ran when someone remembered | `ci: check every pull request with lint, tests and build` |
| — | Colour roles with a light and a dark value, and self-hosted fonts. Before: default greys, with colours written into each component | `feat(ui): add colour tokens and self-hosted fonts` |
| — | Dark mode with a system, light and dark switch, and no white flash on reload | `feat(ui): add dark mode with a system, light and dark switch` |
| — | The note is a sheet on a desk, with no header bar; SVG icons replace the emoji | `feat(ui): lay the note out as a sheet on a desk`, `feat(ui): restyle blocks, the slash menu, banner and toasts` |
| — | The AI loader is a pen that writes where the reply will land. Before: a cat at the bottom of the page | `feat(ai): replace the loading cat with a pen below the block that asked` |
| — | The page list, slash menu, page change and theme move smoothly, and stay still with reduced motion | `feat(ui): add motion to the page list, menu, page change and theme` |
| — | `/favicon.svg` exists again: the J on a green tile | `feat(ui): add a favicon with the J on a green tile` |
| — | To-dos have a checkbox | `feat(editor): add a checkbox to to-do blocks` |
| — | Code blocks show their language, and it can be changed | `feat(editor): show and choose the language of a code block` |
| — | Alt+Up/Down moves a block and keeps the caret | `feat(editor): move blocks with Alt+Up and Alt+Down` |
| — | The caret comes back after a drag | `feat(editor): put the caret back after a drag` |
| — | Drag handles show on touch screens. Before: they needed hover, so blocks couldn't be reordered there | `fix(editor): show drag handles on touch screens` |
| — | Long page titles wrap | `fix(ui): wrap long page titles` |
| — | A message while notes load slowly, and a hint on an empty page without focus | `feat(ui): add a loading message and a hint on empty pages` |
| — | Typing re-renders only the block that changed: about 4 times faster at 300 blocks | `perf(editor): skip re-rendering blocks that didn't change` |
| — | Enter in a to-do starts another one, and on an empty to-do it leaves the list. Before: it always started a paragraph | `feat(editor): continue a to-do list on Enter` |
| — | Enter in a code block adds a line, and Ctrl/Cmd+Enter leaves the block. `/ai` no longer runs in code | `feat(editor): keep Enter inside code blocks` |
| — | The slash menu opens in code only when `/` is the only text. Before: Enter after `cd /` deleted the `/` and added a block | `fix(editor): keep the slash menu out of code` |
| — | Unit tests for moving blocks, late AI replies, deleting pages, `debounce`, the slash search and new blocks. Before: `debounce` could stop saving anything and all tests still passed | `test(store): cover moves, AI inserts and page deletes`, `test(utils): cover debounce`, `test(services): cover new blocks and the slash search` |
| C1 | `/ai` prompts over 2,000 characters are refused, by the browser before sending and by the server. Before: a 4,000,000-character prompt went to Gemini | `fix(ai): cap the prompt length` |
| C1 | At most 20 `/api/` requests per 10 minutes per IP. Checked on the live site: the 21st got a 429, also with a trailing slash, capitals, an encoded letter or a query, and the toast says to wait a few minutes | Vercel firewall rule (`.claude/rules/ai.md`), `fix(ai): explain a 429 from the firewall` |
| — | The README shows the live link and a demo GIF, recorded by a script. The HTML tour, which showed the old layout, is gone | `docs: add a demo GIF and remove the old tour` |
| — | Merging to `main` deploys to production; other branches don't deploy | `feat(deploy): deploy when a pull request is merged to main` |
| C5 | `/ai` works on Vercel. Before: every request on the live site got a 500, because Node couldn't find the server's imports without `.js`. The build now fails if one is missing | `fix(ai): make the server's imports work on Vercel` |
| — | A shared link shows a card with the logo, a line about the app and a small note. PNG icons for browsers without SVG icons and for the iPhone home screen. The real card was checked in WhatsApp | `feat(ui): add a link preview card and PNG icons` |
| — | Line endings normalised to LF | `chore: normalize line endings to LF via .gitattributes` |
