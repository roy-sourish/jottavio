import { shallowEqual } from "react-redux";
import { useAppDispatch, useAppSelector } from "../store/hooks";
import { createPage, selectPageIds } from "../store/pageSlice";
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
      <ul>
        {pageIds.map((id) => (
          <PageListItem key={id} id={id} />
        ))}
      </ul>
      <button
        type="button"
        disabled={!canEdit}
        onClick={handleCreate}
        className="disabled:cursor-not-allowed disabled:opacity-40"
      >
        + New Page
      </button>
    </>
  );
}
