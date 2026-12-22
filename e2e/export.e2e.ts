import { readFile } from "node:fs/promises";
import { expect, test, type Page } from "@playwright/test";
import { blocksIn, changeType, openEmptyNote } from "./note.ts";

const MARKDOWN = `---
title: "Q4: plans?"
icon: "📄"
---

# Goals

- [x] Ship it

\`\`\`javascript
if (done) {
  rest();
}
\`\`\`
`;

/** Writes the note that MARKDOWN describes. */
async function writePlans(page: Page): Promise<void> {
  await openEmptyNote(page);
  await changeType(page, "h1");
  await page.keyboard.type("Goals");
  await page.keyboard.press("Enter");
  await changeType(page, "todo");
  await page.keyboard.type("Ship it");
  await page.getByRole("checkbox").check();

  // Enter twice: the first adds a to-do, the second turns it into a paragraph
  await blocksIn(page).last().click();
  await page.keyboard.press("Enter");
  await page.keyboard.press("Enter");
  await changeType(page, "code");
  await page.keyboard.type("if (done) {");
  await page.keyboard.press("Enter");
  await page.keyboard.type("  rest();");
  await page.keyboard.press("Enter");
  await page.keyboard.type("}");
  await page.getByLabel("Code language").selectOption("javascript");

  await page.getByLabel("Page title").fill("Q4: plans?");
}

test("Export downloads the page as a Markdown file", async ({ page }) => {
  await writePlans(page);

  const download = page.waitForEvent("download");
  await page.getByRole("button", { name: "Export .md" }).click();
  const file = await download;

  // Windows doesn't allow ":" or "?" in a file name
  expect(file.suggestedFilename()).toBe("Q4- plans-.md");
  expect(await readFile(await file.path(), "utf8")).toBe(MARKDOWN);
});

test("Copy puts the same Markdown on the clipboard", async ({
  page,
  context,
}) => {
  await context.grantPermissions(["clipboard-read", "clipboard-write"]);
  await writePlans(page);

  await page.getByRole("button", { name: "Copy as Markdown" }).click();

  await expect(page.getByRole("alert")).toContainText("Copied");
  const copied = await page.evaluate(() => navigator.clipboard.readText());
  // Windows hands back its own line endings
  expect(copied.replaceAll("\r\n", "\n")).toBe(MARKDOWN);
});
