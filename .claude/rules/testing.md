---
paths:
  - "**/*.test.ts"
  - "**/*.test.tsx"
  - "vite.config.ts"
---

# Testing

- **Vitest**, files next to the code, Node environment. Unit-test **pure functions**. Thin browser wrappers (download, clipboard, IndexedDB) are tested by hand or end to end.
- Table-driven `it.each`, with rows that **must change** and rows that **must NOT change** (the second kind catches over-eager logic).
- Current suite: 138 tests in `escape`, `ExportService`, `frontMatter`, `filename`, `storageStatus`, `errorMessage`, `aiThunks` and `AIClient` (with a stubbed `fetch`).
- To test a thunk, build a small store from the reducers (see `aiThunks.test.ts`). Don't import `store/index.ts`: its persistence middleware needs a browser.
- Roy is new to automated testing. When adding tests, explain what each one protects against.

## Still to write (Phase 10 plan)

**Unit**
- `BlockEngine` (every type, `defaultPropertiesFor`)
- `SlashParser` (`/`, `/ai `, mid-word non-trigger; `filterCommands`)
- `validateBlocks`:
  - not an array
  - null items
  - bad `type`
  - non-string `content`
  - empty array
  - extra fields stripped
- `debounce` (trailing fire, `flush`, `cancel`)
- `isProviderName`

**Integration**
- `pageSlice.moveBlock`:
  - down to the end
  - up to the start
  - **down by one into the middle**
  - same id → no-op
  - unknown id → no-op
  - `updatedAt` bumped
- `insertAIBlocks`: appends when `afterId` is null or unknown.
- `AIService.generateBlocks` with a fake `LLMProvider`: retries, then rethrows.
- `api/generate`: 400 on a bad body, 502 on provider failure.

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

**CI:** a GitHub Action running lint, `test:run` and `build` on every push.

**Targets:** >80% coverage on services, >60% overall; 0 ESLint errors; 0 TS errors.
