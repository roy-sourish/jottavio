import { useAppDispatch, useAppSelector } from "../store/hooks";
import { renamePage } from "../store/pageSlice";
import { selectCanEdit } from "../store/uiSlice";

// pb: the letters are taller than the tight line height. Without room for them the
// textarea scrolls by those few pixels, and the title jumps up.
const TITLE =
  "col-start-1 row-start-1 min-w-0 pb-1.5 whitespace-pre-wrap wrap-break-word font-serif text-[34px] font-semibold leading-tight tracking-[-0.02em] lg:text-[44px]";

export default function PageTitle() {
  const dispatch = useAppDispatch();
  const activePageId = useAppSelector((s) => s.pages.activePageId);
  const canEdit = useAppSelector(selectCanEdit);

  const title = useAppSelector(
    (s) => s.pages.list.find((p) => p.id === activePageId)?.title ?? "",
  );

  if (activePageId === null) return null;

  return (
    // A textarea wraps but doesn't grow with its text. The hidden copy shares its
    // grid cell and does grow, so the cell is always tall enough for both.
    <div className="grid">
      <div aria-hidden="true" className={`${TITLE} invisible`}>
        {/* The space keeps an empty title one line tall */}
        {`${title} `}
      </div>
      <textarea
        rows={1}
        aria-label="Page title"
        value={title}
        placeholder="Untitled"
        readOnly={!canEdit}
        onKeyDown={(e) => {
          if (e.key === "Enter" && !e.nativeEvent.isComposing) e.preventDefault();
        }}
        onChange={(e) =>
          dispatch(
            renamePage({
              id: activePageId,
              // A title is one line of text: a paste can still bring line breaks
              title: e.target.value.replace(/[\r\n]+/g, " "),
            }),
          )
        }
        className={`${TITLE} resize-none overflow-hidden bg-transparent text-ink outline-none placeholder:text-ink-muted`}
      />
    </div>
  );
}
