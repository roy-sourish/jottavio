# CLAUDE.md

Guidance for Claude Code in this repository. Detailed per-area notes live in `.claude/rules/` and load automatically when you touch matching files. The prioritised list of open work is `docs/BACKLOG.md`.

## Project

**Jottavio** (called Kiroku until Dec 2026) is a local-first, Notion-style block editor and Roy's portfolio project for an AI-frontend role. Notes live in IndexedDB and never leave the browser. The one exception is `/ai`: the prompt (only the prompt) goes through a Vercel serverless proxy to **Gemini 3.5 Flash-Lite**. The codebase does not use the Claude API.

**Stack:** React 19 · TypeScript (strict) · Redux Toolkit · Tailwind 4 · Vite · `idb` · `nanoid` · `react-toastify` · `@dnd-kit/react` 0.5 · Vitest · Playwright · Vercel

**Environment:** Windows, PowerShell, solo developer. Remote: `github.com/roy-sourish/jottavio`.

## Working with Roy

Roy is building this to learn production engineering and to be able to defend every decision in interviews.

- Explain the **why** (intuition, trade-offs) before writing code. Use plain language; go ELI5 when density rises.
- Keep changes small and reviewable. Read live files before planning; never rely on memory of earlier state.
- When git comes up, teach the command and *why* it works, not just the command.
- Call out the interview angle of a decision when there is one ("an interviewer may ask…").
- Never weaken a locked decision (below) silently. If one needs to change, say so and explain.

### Routine for every fix

Roy must be able to defend each fix, so understanding comes before the commit. Don't skip steps unless Roy says so ("skip the quiz").

1. **Reproduce** the bug in Chrome, on an isolated port (`npm run dev -- --port 5174 --strictPort`) so Roy's notes on :5173 aren't touched.
2. **Explain** what's broken and why in plain language, without code.
3. **Plan:** options plus a recommendation. Wait for Roy's approval.
4. **Code** the fix. For important ones, offer Roy the key lines to write, then review them.
5. **Teach back:** Roy says in their own words what broke, why, and why this fix. Correct any gaps.
6. **Quiz:** one interviewer-style question.
7. **Record:** Roy writes about four lines in `docs/DECISIONS.md` (problem, cause, choice, rejected option; create the file on first use). Correct them, don't write them for Roy.
8. **Commit.**

Small fixes: skip the quiz and keep the record to one line.

## Commands

```bash
npm run dev       # Vite only, :5173. /api routes 404 here: UI work only
vercel dev        # UI + /api together on :3000. Use for anything AI-related
npm run build     # tsc -b over 4 TS projects, then vite build
npm run lint      # ESLint with type info (must be 0 problems)
npm test          # Vitest watch
npm run test:run  # Vitest once. Run before every commit
npm run test:e2e  # Playwright: builds the app, serves it on :4173, tests it in Chromium
node scripts/make-images.mjs  # Redraws the PNGs in public/. After changing the logo, colours or card
node scripts/record-demo.mjs  # Records docs/demo.gif for the README. After a visible change
```

`GEMINI_API_KEY` lives in Vercel's env store (`vercel env add`), never in a committed file, never in a `VITE_` variable, never under `src/`. Restart `vercel dev` after changing env vars. (Vercel doesn't allow *sensitive* vars in Development, so the key is a regular var there.) Never log the key (it has leaked twice): log presence only.

## Architecture: two runtimes

```
┌─ BROWSER (src/) ────────────────┐        ┌─ SERVER (api/, server/) ───────────┐
│  React → Redux → Services       │  HTTP  │  Route → AIService → LLMProvider   │
│  IndexedDB (all note data)      │ ─────► │  Holds the API key. Calls Gemini.  │
└─────────────────────────────────┘        └────────────────────────────────────┘
             └────────── shared/ (types both sides agree on) ──────────┘
```

| Zone | Runs on | Rule |
|---|---|---|
| `src/` | browser | never imports from `server/` |
| `api/` | Vercel | every file is a **public URL**: route entry points only |
| `server/` | Vercel | logic the routes import; holds the key |
| `shared/` | both | types/constants both sides need |

Four TS projects: `tsconfig.app.json` (DOM), `tsconfig.server.json` (Node), `tsconfig.node.json` (Vite config), `tsconfig.e2e.json` (browser tests: Node and DOM). Root `tsconfig.json` only lists references. **Never add `"node"` types to the app config**: it would hide the `process`-in-browser error that guards the boundary. The server config has no `"DOM"` lib for the same reason.

**Browser layers:** UI (`components/`, `hooks/`) → Redux (`store/`) → Services (`services/`, `utils/`) → IndexedDB (`StorageService`) → `POST /api/generate`.

| File | Role |
|---|---|
| `src/types/index.ts` · `shared/types.ts` | `Block`, `Page` (browser) · `BlockType`, `BlockProperties`, `BlockIntent` (shared) |
| `src/store/pageSlice.ts` | pages **and all block data**; every block operation |
| `src/store/uiSlice.ts` | slash menu, `aiPageId`, `aiAfterId`, `sidebarCollapsed`, `storageStatus`, `canPersist`/`canEdit` |
| `src/store/persistenceMiddleware.ts` | debounced save, write guards |
| `src/index.css` · `src/utils/theme.ts` | colour roles, fonts, motion · system/light/dark theme |
| `src/services/BlockEngine.ts` · `PageEngine.ts` | the only block factory · the only blank-page factory |
| `src/services/StorageService.ts` · `tabLock.ts` | IndexedDB · single-writer tab lock |
| `src/components/blocks/TextBlock.tsx` | the one `contentEditable` block (all text types) |
| `server/AIService.ts` · `server/llm/*` | retry loop, time limits, prompt · provider interface, error kinds, Gemini, validator |

## Locked decisions

Each one has a reason; see the matching rule file for detail.

- **One source of truth.** Persistent data lives only in the `pages` slice; `editor` and `ui` hold transient state.
- **Ids over positions.** Block operations take ids (`addBlock({afterId})`, `moveBlock({activeId, overId})`, `insertAIBlocks({pageId, afterId})`), never array indexes.
- **One factory each.** Blocks are created only by `createBlock()`, blank pages only by `createBlankPage()`.
- **The server describes, the browser mints.** The server returns `BlockIntent` (`{type, content}`, no id/timestamps); only the browser turns intents into `Block`s.
- **Reducers stay pure.** `nanoid()`/`Date.now()` run in thunks, factories or `prepare` callbacks, not reducers.
- **Throw, don't return `null`/`[]`** on failure. "Failed" and "empty" must stay distinguishable (this caused defect C2).
- **`unknown` at every trust boundary** (model output, request bodies, caught errors). No `any`.
- **Toasts and banners are a view concern.** Redux holds state; components decide how to show it. Redux never imports Toastify.
- **Colours are named by role** (`bg-sheet`, `text-ink`), with a value per theme in `index.css`. No `gray-*`, hex values or `dark:` in components.
- **Fail safe on storage.** Never write to IndexedDB unless `canPersist(storageStatus)`.
- **LLM output is untrusted input.** Validate, rebuild from verified fields, reject the whole batch on one bad block.

## Conventions

- TypeScript strict + `noUncheckedIndexedAccess` + `verbatimModuleSyntax` (type-only imports use `import type`). `arr[i]` is `T | undefined`: guard it, don't assert. Same flags in `src/` and `server/`.
- Relative imports in `api/`, `server/` and `shared/` end in `.js` (`./AIService.js` finds `AIService.ts`). Node on Vercel needs it; the server project uses `nodenext`, so the build fails without it. `src/` doesn't need it, because Vite bundles it.
- Await or catch every promise (`no-floating-promises`). Use `void` only where a failure is already handled, with a comment saying why.
- IDs come from `nanoid`, never `crypto.randomUUID`.
- Use `useAppDispatch`/`useAppSelector` from `src/store/hooks.ts`, never the raw hooks.
- Exhaustiveness: `Block.tsx` and `blockToMarkdown` use a `never` check, and `STORAGE_BANNERS` is a `Record<StorageStatus, …>`. Adding a union member must break the build until handled. Don't silence it.
- Shared helpers go in **leaf modules** that import nothing back (see `store/appThunk.ts`). `store/index.ts` is the worst place for them.
- Tests sit next to the code (`x.ts` → `x.test.ts`), run in Node, cover pure functions. Table-driven `it.each` with "must change" **and** "must NOT change" rows.

## Git workflow

- Branch per piece of work (`fix/…`, `feat/…`); `main` stays releasable. Merge with a PR: a GitHub ruleset blocks direct pushes to `main` and any merge until CI (`.github/workflows/ci.yml`) passes. CI only starts once a PR is open; use a draft PR for early checks.
- **Merging to `main` deploys to production** (`jottavio.vercel.app`). Other branches don't deploy: `vercel.json` turns them off with `**`, because `*` doesn't match a name with a slash. To undo a bad deploy, run `vercel rollback <deployment>` (the Hobby plan only allows the previous one), then revert the PR. After a rollback, new merges don't go live until you run `vercel promote`.
- **Atomic commits** in Conventional Commits style (`fix(storage): …`, `feat(export): …`). Feature code first; docs in a separate commit.
- Commit messages: subject, blank line, body explaining **why**. On Windows/PowerShell, don't pass multi-line messages with repeated `-m`. Quoting breaks and swallows them into the subject (it happened twice). Use `git commit` with an editor (`core.editor "code --wait"`) or `git commit -F <file>`.
- Line endings are LF, enforced by `.gitattributes` (`* text=auto eol=lf`). VS Code: `"files.eol": "\n"`.
- Rewriting history is fine on an unshared branch (`--force-with-lease`), never on `main`.
- Before committing: `npm run build`, `npm run test:run`, `npm run lint`, and read your own diff.

## Status (Dec 2026)

- **Phases 1–10 done:** foundation, core editing, slash commands, pages, persistence, AI generation, drag-and-drop, Markdown export, polish, tests.
- **Defect pass** (`docs/BACKLOG.md`): groups 1–5, the `npm audit` fixes, CI, the UI redesign ("pen & paper", dark mode, motion) and Enter in to-dos and code blocks are merged to `main`. Group 6 (prompt cap, rate limit, link preview, icons, deploy flow) is done, and the app is live at `https://jottavio.vercel.app/` since 22 Dec 2026.
- **Phase 10 (tests):** the unit gaps, the Playwright setup, the persistence safety tests and the other browser tests are merged to `main`.
- **Next:** V2 (own API key or OpenCode for `/ai`, Markdown import, app-level undo/redo).
- **Later (portfolio roadmap):** streaming + cancellation, an LLM eval harness, Next.js App Router + Vercel AI SDK, local RAG with Transformers.js, a cloud-sync story (notes are tied to one browser today).

## Keeping these docs honest

A doc that lies is worse than none. When a change alters behaviour described here or in `.claude/rules/`, update the doc in the same branch (separate commit). Move finished items out of `docs/BACKLOG.md`. Keep this file under ~200 lines; put area detail in a rule file instead.
