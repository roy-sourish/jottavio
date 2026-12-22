---
paths:
  - "src/services/StorageService.ts"
  - "src/services/tabLock.ts"
  - "src/store/persistenceMiddleware.ts"
  - "src/store/uiSlice.ts"
  - "src/main.tsx"
  - "src/App.tsx"
---

# Persistence (IndexedDB)

## How it works

- **Storage shape:** DB `jottavio-db` v1. Store `pages` holds the whole `Page[]` under one key, `"all-pages"`. Store `meta` holds `lastActivePageId`. Every save writes the full snapshot.
- **`StorageService`:** `loadAll()`, `saveAll(pages)`, `getLastActivePageId()`, `setLastActivePageId(id)`. Never call it from components or reducers; only the bootstrap and the middleware use it.
- **Connection:** `getDB()` caches the open **promise** (not the db), so concurrent callers share one open. It resets the cache on open failure (so it never caches a failure) and in `terminated()` (the browser killed the connection).
- **Bootstrap (`main.tsx`):** a module-scope promise runs once (immune to StrictMode double-invoke):
  1. `acquireWriterLock()`
  2. `loadAll()` + `getLastActivePageId()`
  3. reconcile the active page
  4. dispatch `setStorageStatus`, then one atomic `hydrate({ list, activePageId })`
  5. render. Rendering waits for bootstrap.
- **Middleware:**
  - Compares `pages.list` **by reference**. Immer gives a new reference only on a real change and shares untouched branches.
  - A change triggers a 500 ms debounced `saveAll`.
  - An `activePageId` change triggers `setLastActivePageId` immediately.
  - `visibilitychange`/`pagehide` flush the pending save. This is best-effort: IndexedDB writes are async and can lose the race with teardown.
- **Export reads Redux, not IndexedDB.** IndexedDB can lag up to 500 ms.

## `storageStatus` (uiSlice)

| Status | Meaning | `canPersist` | `canEdit` |
|---|---|---|---|
| `ok` | normal | ✅ | ✅ |
| `save-failed` | last write failed; disk holds the previous snapshot | ✅ keep retrying | ✅ |
| `load-failed` | couldn't read IndexedDB; disk contents **unknown** | ❌ | ✅ scratch only |
| `other-tab` | another tab holds the writer lock | ❌ | ❌ read-only |

- The middleware's guards: **(1)** never save because of `hydrate` (`hydrate.match(action)`); **(2)** never write unless `canPersist(status)`.
- `debouncedSave(list, dispatch)` dispatches `save-failed` on rejection and `ok` on success, so the banner clears itself. Dispatching `ok` from inside the middleware can't loop: it doesn't change `pages.list`.
- `App.tsx` `STORAGE_BANNERS` maps every status to a message (and a Reload button where reloading helps). Components use `selectCanEdit` to disable editing: `TextBlock` `contentEditable`, `PageTitle` `readOnly`, new/delete page, drag handles.

## Single writer tab (`tabLock.ts`)

Two tabs writing the one `"all-pages"` key would overwrite each other. The tab that gets the Web Lock `"jottavio-writer"` is the writer, and holds it for its whole life. Other tabs open as `other-tab`. The browser releases the lock when the tab closes or crashes, so a dead tab never leaves a stale lock (a localStorage flag would).

- No `navigator.locks` (old browser, or `http://` on a LAN IP: Web Locks need a secure context) → behaves as the writer (pre-fix behaviour).
- `request()` rejects → also writer. This is a deliberate **fail-open**, documented in the file.

## Why it's built this way (defects fixed Oct–Dec 2026)

- **C2:** `loadAll` used to return `[]` on error. That looked like a new user, so a blank page was seeded and saved over the real data. "Empty" and "failed" must stay distinct.
- **C4:** `saveAll` was called without `.catch`. That's a *floating promise*: failures only reached the console.
- **Don't block retries on `save-failed`.** The first version did, and that deadlocked recovery: the code that clears the error was gated on the error being clear.
- **M8:** a new connection was opened per call.
- **C3:** multiple tabs overwrote each other's edits.

## Known limitations

- **Out-of-order save results:** a slow failing save can finish after a newer successful one and show a stale `save-failed` banner. It self-heals on the next edit. Fix if needed: number each save and ignore stale results.
- The `other-tab` tab doesn't auto-upgrade when the writer closes; the user presses Reload.
- No schema validation of data read back from IndexedDB. No migrations yet (v1). Bump `DB_VERSION` and handle it in `upgrade` when the shape changes.

## Testing persistence by hand

- Fault-inject with a temporary throw and remove it before committing. Check with `git diff` for leftovers.
- Never reproduce a data-loss bug on notes you care about: export first, or use a separate browser profile.
- Unit tests: `src/store/storageStatus.test.ts` (status rules). Browser tests: `e2e/persistence.e2e.ts` (C2, C3, C4).
