import { expect, test } from "@playwright/test";
import { changeType, expectBlocks, openEmptyNote } from "./note.ts";
import { savedNotes } from "./savedNotes.ts";

test("a ticked to-do survives a reload and can be unticked", async ({
  page,
}) => {
  const checkbox = page.getByRole("checkbox", { name: "Done: buy milk" });
  await openEmptyNote(page);
  await changeType(page, "todo");
  await page.keyboard.type("buy milk");

  await checkbox.check();
  await expectBlocks(page, [["todo [x]", "buy milk"]]);
  await page.reload();
  await expect(checkbox).toBeChecked();

  await checkbox.uncheck();
  await expectBlocks(page, [["todo [ ]", "buy milk"]]);
});

test("the language of a code block survives a reload", async ({ page }) => {
  const language = page.getByLabel("Code language");
  await openEmptyNote(page);
  await changeType(page, "code");
  await page.keyboard.type("print(1)");
  await expect(language).toHaveValue("plaintext");

  await language.selectOption("Python");
  await expect.poll(() => savedNotes(page)).toContain('"language":"python"');
  await page.reload();

  await expect(language).toHaveValue("python");
});

test("a long title wraps, and never holds a line break", async ({ page }) => {
  const title = page.getByLabel("Page title");
  const height = () => title.evaluate((el) => el.clientHeight);
  const hidden = () =>
    title.evaluate((el) => el.scrollHeight - el.clientHeight);
  const long = "A title that is much too long for one line ".repeat(3).trim();
  await openEmptyNote(page);
  await title.fill("Short");
  const oneLine = await height();

  await title.fill(long);
  expect(await height()).toBeGreaterThan(oneLine * 1.5);
  expect(await hidden()).toBeLessThanOrEqual(0);

  await title.press("Enter");
  await expect(title).toHaveValue(long);
  // What a paste with a line break in it does
  await title.fill("Two\nlines");
  await expect(title).toHaveValue("Two lines");
  await expect.poll(() => savedNotes(page)).toContain('"title":"Two lines"');
});
