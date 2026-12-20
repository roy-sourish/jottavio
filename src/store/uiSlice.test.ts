import { describe, expect, it } from "vitest";
import { SLASH_COMMANDS } from "../services/SlashParser";
import { createPage, deletePage, setActivePage } from "./pageSlice";
import uiReducer, {
  closeSlashMenu,
  openSlashMenu,
  requestSlashConfirm,
  setSlashQuery,
  setSlashSelectedIndex,
} from "./uiSlice";

const position = { above: false, top: 0, left: 0, maxHeight: 428 };

const openMenu = () =>
  uiReducer(
    undefined,
    openSlashMenu({
      blockId: "a",
      position,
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
    ["reopening", openSlashMenu({ blockId: "b", position, startIndex: 3 })],
    ["closing", closeSlashMenu()],
  ])("%s clears the old query and highlight", (_name, action) => {
    let state = uiReducer(openMenu(), setSlashQuery("h"));
    state = uiReducer(state, setSlashSelectedIndex(2));
    state = uiReducer(state, action);
    expect(state.slashMenuQuery).toBe("");
    expect(state.slashSelectedIndex).toBe(0);
  });
});

describe("slash menu on a page change", () => {
  // L1: the menu stayed open over the next page. A command clicked there waited
  // in the store, then ran on the old page when the user went back.
  it.each([
    ["opening a page", setActivePage("B")],
    ["creating a page", createPage()],
    ["deleting a page", deletePage("A")],
  ])("%s closes it and drops a waiting command", (_name, action) => {
    const command = SLASH_COMMANDS[1];
    if (!command) throw new Error("no command to test with");

    let state = uiReducer(openMenu(), requestSlashConfirm(command));
    state = uiReducer(state, action);
    expect(state).toEqual(uiReducer(undefined, closeSlashMenu()));
  });
});
