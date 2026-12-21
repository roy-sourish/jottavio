import { toast } from "react-toastify";
import { useAppSelector } from "../store/hooks";
import { exportToMarkdown } from "../services/markdown/ExportService";
import { toSafeFilename } from "../utils/filename";
import { downloadTextFile } from "../utils/download";
import { CopyIcon, DownloadIcon } from "./Icons";

const BUTTON =
  "flex size-11 items-center justify-center gap-2 whitespace-nowrap rounded-lg text-sm font-medium text-ink-muted transition-colors hover:bg-tint hover:text-ink md:size-10 xl:w-auto xl:justify-start xl:px-3 xl:hover:bg-desk-hover";

/**
 * Page-level actions: download or copy the page as Markdown.
 *
 * Note: the Markdown is built inside the click handlers, NOT during render.
 * This component re-renders on every keystroke (the page object changes),
 * and converting the whole page each time would be wasted work.
 */
export default function PageActions() {
  const activePage = useAppSelector((s) =>
    s.pages.list.find((p) => p.id === s.pages.activePageId),
  );

  if (!activePage) return null;

  const handleExport = () => {
    const markdown = exportToMarkdown(activePage);
    downloadTextFile(toSafeFilename(activePage.title), markdown);
  };

  const handleCopy = async () => {
    try {
      // Can be refused: no permission, or the page isn't on https/localhost
      await navigator.clipboard.writeText(exportToMarkdown(activePage));
      toast.success("Copied page as Markdown");
    } catch {
      toast.error("Couldn't copy to clipboard");
    }
  };

  // Icons in the sheet's top corner. From xl up there is room to sit on the desk
  // beside the sheet (left-full = just past its right edge), so the text shows.
  return (
    <div className="absolute right-1 top-1.5 flex md:right-3 md:top-3 xl:left-full xl:right-auto xl:top-0 xl:ml-3 xl:flex-col">
      <button
        type="button"
        onClick={handleCopy}
        aria-label="Copy as Markdown"
        title="Copy as Markdown"
        className={BUTTON}
      >
        <CopyIcon />
        <span className="hidden xl:inline">Copy as Markdown</span>
      </button>
      <button
        type="button"
        onClick={handleExport}
        aria-label="Export .md"
        title="Export .md"
        className={BUTTON}
      >
        <DownloadIcon />
        <span className="hidden xl:inline">Export .md</span>
      </button>
    </div>
  );
}
