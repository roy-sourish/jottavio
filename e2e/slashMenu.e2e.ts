import { expect, test } from "@playwright/test";
import {
  changeType,
  expectBlocks,
  moveCaretTo,
  openEmptyNote,
} from "./note.ts";

test("/h1 turns an empty block into a heading", async ({ page }) => {
  await openEmptyNote(page);

  await page.keyboard.type("/h1");
  await page.keyboard.press("Enter");
  await page.keyboard.type("Plans");

  await expectBlocks(page, [["heading_1", "Plans"]]);
});

// H6: the menu guessed where the "/" was, and Enter could cut the text around it.
// It depended on a space at the end of the block, so both kinds are here.
for (const { where, text, caret } of [
  { where: "before the text", text: "good morning", caret: 0 },
  { where: "before text that ends in a space", text: "good morning ", caret: 0 },
  { where: "in the middle", text: "good morning", caret: 5 },
  { where: "in the middle, with a space at the end", text: "good morning ", caret: 5 },
  { where: "after the text", text: "good morning ", caret: 13 },
]) {
  test(`/h1 ${where} adds a heading below and keeps the text`, async ({
    page,
  }) => {
    await openEmptyNote(page);
    await page.keyboard.type(text);
    await moveCaretTo(page, caret);

    await page.keyboard.type("/h1");
    await page.keyboard.press("Enter");
    await page.keyboard.type("Plans");

    await expectBlocks(page, [
      ["paragraph", text],
      ["heading_1", "Plans"],
    ]);
  });
}

// M9: the menu opened under a mouse nobody had touched, which moved the highlight,
// so Enter picked the wrong command.
test("a resting mouse doesn't change the highlighted command", async ({
  page,
}) => {
  const third = page.getByRole("option", { name: "Heading 3" });
  await openEmptyNote(page);

  // Open the menu once to find the row, then rest the mouse where it was
  await page.keyboard.type("/hea");
  const row = await third.boundingBox();
  if (!row) throw new Error("Heading 3 isn't in the menu");
  await page.keyboard.press("ControlOrMeta+A");
  await page.keyboard.press("Backspace");
  await expect(page.getByRole("listbox")).toBeHidden();
  await page.mouse.move(row.x + row.width / 2, row.y + row.height / 2);

  await page.keyboard.type("/hea");
  // The browser only notices the row under the mouse a moment later
  await expect
    .poll(() => third.evaluate((option) => option.matches(":hover")))
    .toBe(true);

  await expect(
    page.getByRole("option", { name: "Heading 1" }),
  ).toHaveAttribute("aria-selected", "true");
  await page.keyboard.press("Enter");
  await expectBlocks(page, [["heading_1", ""]]);
});

test("/h2 changes an empty code block into a heading", async ({ page }) => {
  await openEmptyNote(page);
  await changeType(page, "code");
  await expect(page.getByLabel("Code language")).toBeVisible();

  await changeType(page, "h2");
  await page.keyboard.type("Plans");

  await expectBlocks(page, [["heading_2", "Plans"]]);
});

// Enter after "cd /" used to pick a command, which deleted the "/".
test("a / after other text in code is just text", async ({ page }) => {
  await openEmptyNote(page);
  await changeType(page, "code");

  await page.keyboard.type("cd /");
  await page.keyboard.press("Enter");
  await page.keyboard.type("ls");

  await expectBlocks(page, [["code", "cd /\nls"]]);
});
