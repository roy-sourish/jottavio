import { shallowEqual } from "react-redux";
import { useAppDispatch, useAppSelector } from "../store/hooks";
import { createPage, selectPageIds } from "../store/pageSlice";
import { PlusIcon } from "./Icons";
import PageListItem from "./PageListItem";
import { selectCanEdit, setSidebarCollapsed } from "../store/uiSlice";
import { isWideScreen } from "../utils/wideScreen";

export default function Sidebar() {
  const pageIds = useAppSelector(selectPageIds, shallowEqual);
  const dispatch = useAppDispatch();
  const canEdit = useAppSelector(selectCanEdit);

  const handleCreate = () => {
    dispatch(createPage());
    if (!isWideScreen()) dispatch(setSidebarCollapsed(true));
  };

  return (
    <>
      <ul className="flex flex-col gap-0.5">
        {pageIds.map((id) => (
          <PageListItem key={id} id={id} />
        ))}
      </ul>
      <button
        type="button"
        disabled={!canEdit}
        onClick={handleCreate}
        className="mt-2.5 flex min-h-11 items-center gap-2 rounded-lg px-3 text-sm font-semibold text-accent transition-colors hover:bg-desk-hover disabled:cursor-not-allowed disabled:opacity-40 md:min-h-10"
      >
        <PlusIcon />
        New page
      </button>
    </>
  );
}
