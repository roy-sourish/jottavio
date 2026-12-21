import { useEffect, useRef } from "react";
import EditorCanvas from "./components/EditorCanvas";
import { SidebarIcon } from "./components/Icons";
import Logo from "./components/Logo";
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
      className="flex items-center justify-between gap-4 bg-warning px-5 py-2.5 text-[15px] font-medium text-on-warning"
    >
      <span>{banner.message}</span>
      {banner.offerReload && (
        <button
          type="button"
          onClick={() => window.location.reload()}
          className="min-h-9 shrink-0 rounded-lg border border-current px-3.5 text-sm font-semibold focus-visible:outline-current"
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
      {/* Not at the top: a toast there would cover Copy and Export */}
      <ToastContainer position="bottom-right" hideProgressBar />
      <div className="flex h-dvh flex-col">
        <StorageBanner status={storageStatus} />
        {/* The desk: page list on the left, the note's sheet beside it.
            --desk-inset centres the page list, sheet and page actions (83rem
            together) on wide windows. It is padding inside the sidebar, not a
            margin around everything, so <main> still reaches the window's edge
            and the wheel scrolls the note from there. */}
        <div className="relative flex min-h-0 flex-1 overflow-hidden [--desk-inset:max(1.25rem,calc((100vw-83rem)/2))]">
          {/* Outside both the sidebar and <main>, though it looks like part of
              them: Escape gives it focus, and either one can be hidden or inert. */}
          <button
            ref={toggleRef}
            type="button"
            onClick={() => dispatch(toggleSidebar())}
            aria-label="Toggle sidebar"
            aria-expanded={!sidebarCollapsed}
            aria-controls="sidebar"
            className={`absolute z-50 flex size-11 items-center justify-center rounded-lg text-ink-muted hover:text-ink md:top-6 md:size-10 md:hover:bg-desk-hover ${
              sidebarCollapsed
                ? "left-0.5 top-1.5 bg-sheet md:left-(--desk-inset) md:bg-transparent"
                : "left-64 top-2.5 md:left-[calc(var(--desk-inset)+12.25rem)]"
            }`}
          >
            <SidebarIcon />
          </button>
          {!sidebarCollapsed && (
            <div
              aria-hidden="true"
              onClick={() => dispatch(setSidebarCollapsed(true))}
              className="absolute inset-0 z-30 bg-black/45 md:hidden"
            />
          )}
          {/* No right padding from md up: the open page's tab touches the sheet */}
          <aside
            id="sidebar"
            className={`absolute inset-y-0 left-0 z-40 w-78 shrink-0 flex-col gap-5 bg-desk px-3 pb-6 pt-2.5 shadow-raised md:static md:w-[calc(var(--desk-inset)+15.75rem)] md:pl-(--desk-inset) md:pr-0 md:pt-6 md:shadow-none ${sidebarCollapsed ? "hidden" : "flex"}`}
          >
            <div className="flex h-11 items-center gap-2 pl-1.5 md:h-10 md:pl-0">
              <Logo className="size-8.5" />
              <span className="font-serif text-[21px] font-semibold tracking-[-0.01em]">
                Jottavio
              </span>
            </div>
            {/* Only the list scrolls, so the theme switch stays at the bottom */}
            <div className="min-h-0 flex-1 overflow-y-auto [scrollbar-width:thin]">
              <Sidebar />
            </div>
            <ThemeToggle />
          </aside>

          {/* inert: Tab must not reach the editor while the sidebar hides it */}
          <main
            inert={sidebarCoversEditor}
            className="flex min-w-0 flex-1 overflow-hidden"
          >
            <EditorCanvas />
          </main>
        </div>
      </div>
    </>
  );
}
