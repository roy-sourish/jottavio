import { expect, test } from "@playwright/test";
import { savedNotes } from "./savedNotes.ts";

test("text is still there after a reload", async ({ page }) => {
  const text = "Buy oat milk";
  // A new note has one block. Blocks are comboboxes because of the slash menu.
  const block = page.getByRole("main").getByRole("combobox");

  await page.goto("/");
  await block.click();
  await page.keyboard.type(text);

  // Saving waits 500 ms after the last key. Reloading earlier would race it.
  await expect.poll(() => savedNotes(page)).toContain(text);
  await page.reload();

  await expect(block).toHaveText(text);
});
