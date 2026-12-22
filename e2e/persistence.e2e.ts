import { expect, test, type Page } from "@playwright/test";
import { breakLoading, breakSaving } from "./breakStorage.ts";
import { savedNotes } from "./savedNotes.ts";

// A new note has one block. Blocks are comboboxes because of the slash menu.
const blockIn = (page: Page) => page.getByRole("main").getByRole("combobox");

/** Opens the app, types into the new note and waits until it is on disk. */
async function writeNote(page: Page, text: string): Promise<void> {
  await page.goto("/");
  await blockIn(page).click();
  await page.keyboard.type(text);
  // Saving waits 500 ms after the last key. Going on earlier would race it.
  await expect.poll(() => savedNotes(page)).toContain(text);
}

test("text is still there after a reload", async ({ page }) => {
  await writeNote(page, "Buy oat milk");

  await page.reload();

  await expect(blockIn(page)).toHaveText("Buy oat milk");
});

// C2: a failed load looked like "no notes yet", so a blank page was saved over
// the real ones.
test("a failed load never overwrites the saved notes", async ({
  page,
  context,
}) => {
  await writeNote(page, "Buy oat milk");
  const before = await savedNotes(page);

  await breakLoading(page);
  await page.clock.install();
  await page.reload();
  await expect(page.getByText("Couldn't load your notes")).toBeVisible();

  await blockIn(page).click();
  await page.keyboard.type("Scratch");
  await expect(blockIn(page)).toHaveText("Scratch");
  // Past the save delay: a save that was going to happen has happened.
  await page.clock.fastForward(1000);
  expect(await savedNotes(page)).toBe(before);

  // Loading only fails in the first tab, so a new one finds the note.
  await page.close();
  const newTab = await context.newPage();
  await newTab.goto("/");
  await expect(blockIn(newTab)).toHaveText("Buy oat milk");
});

// C3: two tabs save under one key, so each overwrote the other's edits.
test("a second tab is read-only until the first one closes", async ({
  page: first,
  context,
}) => {
  await writeNote(first, "Buy oat milk");
  const before = await savedNotes(first);

  const second = await context.newPage();
  await second.clock.install();
  await second.goto("/");
  await expect(second.getByText("open in another tab")).toBeVisible();

  await blockIn(second).click();
  await second.keyboard.type("Overwrite");
  await second.getByLabel("Page title").click();
  await second.keyboard.type("Overwrite");
  await second.clock.fastForward(1000);
  await expect(blockIn(second)).toHaveText("Buy oat milk");
  expect(await savedNotes(second)).toBe(before);

  await first.close();
  // The browser frees the closed tab's lock a moment later.
  await expect
    .poll(() =>
      second.evaluate(async () => (await navigator.locks.query()).held?.length),
    )
    .toBe(0);
  await second.getByRole("button", { name: "Reload" }).click();
  await expect(second.getByText("open in another tab")).toBeHidden();

  await blockIn(second).click();
  await second.keyboard.press("End");
  await second.keyboard.type(" and bread");
  await expect
    .poll(() => savedNotes(second))
    .toContain("Buy oat milk and bread");
});

// C4: a failed save only reached the console, so people kept typing into a page
// that wasn't being saved.
test("a failed save shows a warning, and the next edit saves everything", async ({
  page,
}) => {
  const warning = page.getByText("Your latest changes couldn't be saved");
  await writeNote(page, "Buy oat milk");

  const repairSaving = await breakSaving(page);
  await page.keyboard.type(", bread");
  await expect(warning).toBeVisible();
  expect(await savedNotes(page)).not.toContain("bread");

  await repairSaving();
  await page.keyboard.type(", eggs");
  await expect(warning).toBeHidden();
  expect(await savedNotes(page)).toContain("Buy oat milk, bread, eggs");
});
