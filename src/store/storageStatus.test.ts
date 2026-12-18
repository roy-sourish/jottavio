import { describe, expect, it } from "vitest";
import { canEdit, canPersist, type StorageStatus } from "./uiSlice";

describe("storage status rules", () => {
  // The whole point of these rules is which statuses may NOT write, so every
  // status is listed explicitly: adding one means deciding its row here too.
  it.each<[StorageStatus, boolean, boolean]>([
    // status         persist  edit
    ["ok",            true,    true],
    ["save-failed",   true,    true],  // keep retrying: disk holds the last good snapshot
    ["load-failed",   false,   true],  // disk contents unknown; scratch editing only
    ["other-tab",     false,   false], // another tab is the writer
  ])("%s → canPersist=%s, canEdit=%s", (status, persist, edit) => {
    expect(canPersist(status)).toBe(persist);
    expect(canEdit(status)).toBe(edit);
  });
});
