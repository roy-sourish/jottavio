import { expect, test, type Page } from "@playwright/test";
import { blocksIn, expectBlocks, openEmptyNote } from "./note.ts";

test.use({ permissions: ["clipboard-read", "clipboard-write"] });

/**
 * Copies the way a website or an editor does, then pastes with the keyboard.
 * Playwright's headless browser has a clipboard of its own. With --headed, this
 * would replace what is on yours.
 */
async function paste(page: Page, text: string, html?: string): Promise<void> {
  await page.evaluate(
    async ([text, html]) => {
      const copied: Record<string, string> = { "text/plain": text };
      if (html !== undefined) copied["text/html"] = html;
      await navigator.clipboard.write([new ClipboardItem(copied)]);
    },
    [text, html] as const,
  );
  await page.keyboard.press("ControlOrMeta+V");
}

// H2: the formatting was shown but never saved, so it was gone after a reload,
// and "/" stopped working in that block.
test("rich text is pasted as plain text", async ({ page }) => {
  await openEmptyNote(page);

  await paste(
    page,
    "Plans\nBuy oat milk",
    "<h2>Plans</h2><p>Buy <b>oat</b> <i>milk</i></p>",
  );
  await expectBlocks(page, [["paragraph", "Plans\nBuy oat milk"]]);
  await expect(blocksIn(page).locator("h2, p, b, i, span")).toHaveCount(0);

  await page.keyboard.type(" /h1");
  await page.keyboard.press("Enter");
  await expectBlocks(page, [
    ["paragraph", "Plans\nBuy oat milk "],
    ["heading_1", ""],
  ]);
});

// Copying a whole line from a code editor includes its line break, which Chrome
// turned into extra blank lines. Our code inserts this text as HTML, so it must
// be escaped first.
test("text that ends in a line break adds no blank lines, and HTML in it stays text", async ({
  page,
}) => {
  await openEmptyNote(page);

  await paste(page, "one\r\n<b>two</b> &amp; three\r\n");
  await page.keyboard.type("!");

  await expectBlocks(page, [["paragraph", "one\n<b>two</b> &amp; three!"]]);
});

for (const { kind, text } of [
  { kind: "text", text: "new" },
  { kind: "text that ends in a line break", text: "new\n" },
]) {
  test(`pasting ${kind} over a selection can be undone and redone`, async ({
    page,
  }) => {
    await openEmptyNote(page);
    await page.keyboard.type("old");

    await page.keyboard.press("ControlOrMeta+A");
    await paste(page, text);
    await expectBlocks(page, [["paragraph", "new"]]);

    await page.keyboard.press("ControlOrMeta+Z");
    await expectBlocks(page, [["paragraph", "old"]]);
    await page.keyboard.press("ControlOrMeta+Shift+Z");
    await expectBlocks(page, [["paragraph", "new"]]);
  });
}
