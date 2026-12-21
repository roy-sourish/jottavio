import { StrictMode } from "react";
import { createRoot } from "react-dom/client";
import "./index.css";
import App from "./App.tsx";
import { Provider } from "react-redux";
import { store } from "./store/index.ts";
import { getLastActivePageId, loadAll } from "./services/StorageService.ts";
import { createBlankPage } from "./services/PageEngine.ts";
import type { Page } from "./types/index.ts";
import { hydrate } from "./store/pageSlice.ts";
import {
  setSidebarCollapsed,
  setStorageStatus,
  type StorageStatus,
} from "./store/uiSlice.ts";
import { isWideScreen, onWideScreenChange } from "./utils/wideScreen.ts";
import { acquireWriterLock } from "./services/tabLock.ts";
import { startTheme } from "./utils/theme.ts";

startTheme();

interface BootstrapResult {
  list: Page[];
  activePageId: string | null;
  storageStatus: StorageStatus;
}

const bootstrap = (async (): Promise<BootstrapResult> => {
  // Decide who may write BEFORE reading, so the writer tab loads the latest data.
  const isWriter = await acquireWriterLock();

  try {
    const [list, savedId] = await Promise.all([
      loadAll(),
      getLastActivePageId(),
    ]);
    if (list.length === 0) {
      const seeded = createBlankPage();
      return {
        list: [seeded],
        activePageId: seeded.id,
        storageStatus: isWriter ? "ok" : "other-tab",
      };
    }

    const savedPage = list.find((p) => p.id === savedId);
    const activePageId = savedPage?.id ?? list[0]?.id ?? null;

    return {
      list,
      activePageId,
      storageStatus: isWriter ? "ok" : "other-tab",
    };
  } catch {
    // Load failed. We don't know what's on disk. Give the user a working
    // scratch page, but flag it so the middleware never writes (fail safe).
    // loadAll() already logged the real error with its cause.
    const seeded = createBlankPage();
    return {
      list: [seeded],
      activePageId: seeded.id,
      storageStatus: "load-failed",
    };
  }
})();

// void: bootstrap already turns a failed load into a status. Anything else that
// throws here is a bug, and the browser still logs it.
void (async () => {
  const { list, activePageId, storageStatus } = await bootstrap;
  store.dispatch(setStorageStatus(storageStatus));
  store.dispatch(hydrate({ list, activePageId }));

  // Before the first render, so the sidebar doesn't flash open on a phone
  store.dispatch(setSidebarCollapsed(!isWideScreen()));
  onWideScreenChange((isWide) =>
    store.dispatch(setSidebarCollapsed(!isWide)),
  );

  createRoot(document.getElementById("root")!).render(
    <StrictMode>
      <Provider store={store}>
        <App />
      </Provider>
    </StrictMode>,
  );
})();
