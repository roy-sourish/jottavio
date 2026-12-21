import { useAppDispatch, useAppSelector } from "../store/hooks";
import { renamePage } from "../store/pageSlice";
import { selectCanEdit } from "../store/uiSlice";
export default function PageTitle() {
  const dispatch = useAppDispatch();
  const activePageId = useAppSelector((s) => s.pages.activePageId);
  const canEdit = useAppSelector(selectCanEdit);

  const title = useAppSelector(
    (s) => s.pages.list.find((p) => p.id === activePageId)?.title ?? "",
  );

  if (activePageId === null) return null;

  return (
    <input
      type="text"
      aria-label="Page title"
      value={title}
      placeholder="Untitled"
      readOnly={!canEdit}
      onChange={(e) =>
        dispatch(renamePage({ id: activePageId, title: e.target.value }))
      }
      className="w-full bg-transparent font-serif text-[34px] font-semibold leading-tight tracking-[-0.02em] text-ink outline-none placeholder:text-ink-muted lg:text-[44px]"
    />
  );
}
