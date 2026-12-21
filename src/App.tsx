import { useEffect, useRef } from "react";
import EditorCanvas from "./components/EditorCanvas";
import Sidebar from "./components/Sidebar";
import ThemeToggle from "./components/ThemeToggle";
import { ToastContainer } from "react-toastify";
import { useAppDispatch, useAppSelector } from "./store/hooks";
import {
  setSidebarCollapsed,
  toggleSidebar,
  type StorageStatus,
} from "./store/uiSlice";
import { isWideScreen } from "./utils/wideScreen";
import { useWideScreen } from "./hooks/useWideScreen";

interface BannerContent {
  message: string;
  offerReload: boolean;
}

// Record<StorageStatus, …> means a new status won't compile until it has an entry here.
const STORAGE_BANNERS: Record<StorageStatus, BannerContent | null> = {
  ok: null,
  "load-failed": {
    message:
      "Couldn't load your notes. Changes in this session won't be saved.",
    offerReload: true,
  },
  "save-failed": {
    message:
      "Your latest changes couldn't be saved. Jottavio will retry on your next edit. Use Export .md to keep a copy.",
    offerReload: false,
  },
  "other-tab": {
    message:
      "Jottavio is open in another tab, so this tab is read-only to keep the two from overwriting each other. Close the other tab, then reload to edit here.",
    offerReload: true,
  },
};

function StorageBanner({ status }: { status: StorageStatus }) {
  const banner = STORAGE_BANNERS[status];
  if (!banner) return null;

  return (
    <div
      role="alert"
      className="flex items-center justify-between gap-4 border-b border-amber-200 bg-amber-50 px-6 py-2 text-sm text-amber-900"
    >
      <span>{banner.message}</span>
      {banner.offerReload && (
        <button
          type="button"
          onClick={() => window.location.reload()}
          className="shrink-0 rounded border border-amber-300 px-2 py-0.5 font-medium hover:bg-amber-100"
        >
          Reload
        </button>
      )}
    </div>
  );
}

export default function App() {
  const dispatch = useAppDispatch();
  const storageStatus = useAppSelector((s) => s.ui.storageStatus);
  const sidebarCollapsed = useAppSelector((s) => s.ui.sidebarCollapsed);
  // Subscribed, not read once: widening the window with the sidebar open doesn't
  // change sidebarCollapsed, so nothing else would re-render and clear `inert`.
  const isWide = useWideScreen();
  const sidebarCoversEditor = !sidebarCollapsed && !isWide;
  const toggleRef = useRef<HTMLButtonElement>(null);

  // Escape closes the sidebar only while it covers the editor (small screens)
  useEffect(() => {
    if (sidebarCollapsed) return;
    const handleKeyDown = (e: KeyboardEvent) => {
      if (e.key !== "Escape" || isWideScreen()) return;
      dispatch(setSidebarCollapsed(true));
      // The focused item may have just been hidden
      toggleRef.current?.focus();
    };

    document.addEventListener("keydown", handleKeyDown);
    return () => document.removeEventListener("keydown", handleKeyDown);
  }, [sidebarCollapsed, dispatch]);

  return (
    <>
      <ToastContainer />
      <div className="h-dvh flex flex-col">
        {/* Header */}
        <header className="flex items-center gap-3 bg-white border-b border-gray-200 px-4 py-4">
          <button
            ref={toggleRef}
            type="button"
            onClick={() => dispatch(toggleSidebar())}
            aria-label="Toggle sidebar"
            aria-expanded={!sidebarCollapsed}
            aria-controls="sidebar"
            className="rounded px-2 text-gray-500 hover:bg-gray-100 hover:text-gray-900"
          >
            ☰
          </button>
          <span>
            Jottavio
          </span>
        </header>
        <StorageBanner status={storageStatus} />
        {/* Main layout: Sidebar + Editor */}
        <div className="relative flex flex-1 overflow-hidden">
          {!sidebarCollapsed && (
            <div
              aria-hidden="true"
              onClick={() => dispatch(setSidebarCollapsed(true))}
              className="absolute inset-0 z-30 bg-black/20 md:hidden"
            />
          )}
          <aside
            id="sidebar"
            className={`absolute inset-y-0 left-0 z-40 w-64 shrink-0 flex-col gap-4 bg-gray-50 border-r border-gray-200 p-4 md:static ${sidebarCollapsed ? "hidden" : "flex"}`}
          >
            {/* Only the list scrolls, so the theme switch stays at the bottom */}
            <div className="min-h-0 flex-1 overflow-y-auto">
              <Sidebar />
            </div>
            <ThemeToggle />
          </aside>

          {/* inert: Tab must not reach the editor while the sidebar hides it */}
          <main
            inert={sidebarCoversEditor}
            className="flex-1 overflow-hidden flex"
          >
            <EditorCanvas />
          </main>
        </div>
      </div>
    </>
  );
}
