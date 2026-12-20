import { describe, expect, it } from "vitest";
import uiReducer, {
  closeSlashMenu,
  openSlashMenu,
  setSlashQuery,
  setSlashSelectedIndex,
} from "./uiSlice";

const openMenu = () =>
  uiReducer(
    undefined,
    openSlashMenu({
      blockId: "a",
      position: { top: 0, left: 0 },
      startIndex: 0,
    }),
  );

describe("slash menu query and highlight", () => {
  // M9: index 5 was "Quote" in the full list, and nothing once "h1" shrank it to
  // one item, so Enter did nothing.
  it("highlights the first result when the query changes", () => {
    let state = uiReducer(openMenu(), setSlashSelectedIndex(5));
    state = uiReducer(state, setSlashQuery("h"));
    expect(state.slashMenuQuery).toBe("h");
    expect(state.slashSelectedIndex).toBe(0);
  });

  // An edit after the caret fires input without changing the query: the list is
  // the same, so the user's choice must survive.
  it("keeps the highlight when the query is unchanged", () => {
    let state = uiReducer(openMenu(), setSlashQuery("h"));
    state = uiReducer(state, setSlashSelectedIndex(2));
    state = uiReducer(state, setSlashQuery("h"));
    expect(state.slashSelectedIndex).toBe(2);
  });

  it.each([
    ["reopening", openSlashMenu({ blockId: "b", position: { top: 0, left: 0 }, startIndex: 3 })],
    ["closing", closeSlashMenu()],
  ])("%s clears the old query and highlight", (_name, action) => {
    let state = uiReducer(openMenu(), setSlashQuery("h"));
    state = uiReducer(state, setSlashSelectedIndex(2));
    state = uiReducer(state, action);
    expect(state.slashMenuQuery).toBe("");
    expect(state.slashSelectedIndex).toBe(0);
  });
});
