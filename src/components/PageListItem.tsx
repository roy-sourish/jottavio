import { useEffect, useRef, useState } from "react";
import { useAppDispatch, useAppSelector } from "../store/hooks";
import { deletePage, setActivePage } from "../store/pageSlice";
import { selectCanEdit, setSidebarCollapsed } from "../store/uiSlice";
import { displayTitle } from "../utils/displayTitle";
import { isWideScreen } from "../utils/wideScreen";
import { TrashIcon } from "./Icons";

export default function PageListItem({ id }: { id: string }) {
  const dispatch = useAppDispatch();
  const title = useAppSelector((s) =>
    displayTitle(s.pages.list.find((p) => p.id === id)?.title ?? ""),
  );

  const active = useAppSelector((s) => s.pages.activePageId) === id;
  const canEdit = useAppSelector(selectCanEdit);

  const [confirming, setConfirming] = useState(false);
  const timerRef = useRef<number | null>(null);

  const handleOpen = () => {
    dispatch(setActivePage(id));
    // On a phone the sidebar covers the page that was just opened
    if (!isWideScreen()) dispatch(setSidebarCollapsed(true));
  };

  const handleDeleteClick = () => {
    if (confirming) {
      // second click -> commit. Clear the pending timer.
      if (timerRef.current) clearTimeout(timerRef.current);
      dispatch(deletePage(id));
      return;
    }

    // first click -> arm, and schedule auto-disarm
    setConfirming(true);
    timerRef.current = window.setTimeout(() => {
      setConfirming(false);
      timerRef.current = null;
    }, 3000);
  };

  // safety net: if the row unmounts while a timer is pending
  // (e.g. the user deletes a different row and the list re-renders),
  // cancel it so it never fires on a dead component.
  useEffect(() => {
    return () => {
      if (timerRef.current) clearTimeout(timerRef.current);
    };
  }, []);

  return (
    // From md up the open page is a paper tab: same colour as the sheet, and
    // square on the right, where the two touch.
    <li
      className={`group flex items-center rounded-lg transition-colors md:rounded-r-none ${
        active ? "bg-sheet text-ink" : "text-ink-muted hover:text-ink"
      }`}
    >
      <button
        type="button"
        // min-w-0: a flex item won't shrink below its text otherwise, so a long
        // title would push the delete button out of the sidebar
        className={`h-11 min-w-0 flex-1 truncate rounded-lg pl-3.5 pr-2 text-left text-[15px] -outline-offset-2 ${active ? "font-semibold" : "font-medium"}`}
        title={title}
        aria-current={active ? "page" : undefined}
        onClick={handleOpen}
      >
        {title}
      </button>
      <button
        type="button"
        // On the other rows it appears on hover or focus. Phones have no hover,
        // so there it always shows.
        className={`flex h-9 shrink-0 items-center justify-center rounded-lg -outline-offset-2 transition-[color,background-color,opacity] disabled:cursor-not-allowed disabled:text-ink-muted/40 ${
          confirming
            ? "mr-1 bg-danger px-3 text-sm font-semibold text-on-danger"
            : "w-11 text-ink-muted hover:text-ink md:w-9"
        } ${
          active || confirming
            ? ""
            : "md:opacity-0 md:group-hover:opacity-100 md:focus-visible:opacity-100"
        }`}
        disabled={!canEdit}
        onClick={handleDeleteClick}
        aria-label={`${confirming ? "Confirm delete page" : "Delete page"}: ${title}`}
      >
        {confirming ? "Confirm" : <TrashIcon />}
      </button>
    </li>
  );
}
