import EditorCanvas from "./components/EditorCanvas";
import Sidebar from "./components/Sidebar";
import { ToastContainer } from "react-toastify";
import { useAppSelector } from "./store/hooks";
import type { StorageStatus } from "./store/uiSlice";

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
      "Your latest changes couldn't be saved. Kiroku will retry on your next edit. Use Export .md to keep a copy.",
    offerReload: false,
  },
  "other-tab": {
    message:
      "Kiroku is open in another tab, so this tab is read-only to keep the two from overwriting each other. Close the other tab, then reload to edit here.",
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
  const storageStatus = useAppSelector((s) => s.ui.storageStatus);

  return (
    <>
      <ToastContainer />
      <div className="h-screen flex flex-col">
        {/* Header */}
        <header className="bg-white border-b border-gray-200 px-6 py-4">
          Kiroku <span className="text-sm font-normal text-gray-500">記録</span>
        </header>
        <StorageBanner status={storageStatus} />
        {/* Main layout: Sidebar + Editor */}
        <div className="flex flex-1 overflow-hidden">
          <aside className="w-64 bg-gray-50 border-r border-gray-200 p-4">
            <div className="mb-4">
              <Sidebar />
            </div>
          </aside>

          <main className="flex-1 overflow-hidden flex">
            <EditorCanvas />
          </main>
        </div>
      </div>
    </>
  );
}
