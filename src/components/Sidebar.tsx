import { shallowEqual } from "react-redux";
import { useAppDispatch, useAppSelector } from "../store/hooks";
import { createPage, selectPageIds } from "../store/pageSlice";
import PageListItem from "./PageListItem";
import { selectCanEdit } from "../store/uiSlice";

export default function Sidebar() {
  const pageIds = useAppSelector(selectPageIds, shallowEqual);
  const dispatch = useAppDispatch();
  const canEdit = useAppSelector(selectCanEdit);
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
        onClick={() => dispatch(createPage())}
        className="disabled:cursor-not-allowed disabled:opacity-40"
      >
        + New Page
      </button>
    </>
  );
}
