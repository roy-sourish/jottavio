import type { Page } from "@playwright/test";

// These replace the browser's own IndexedDB calls, so the app has no test-only
// switch in it. The callbacks run in the browser and can't use this file's code.

/** Every load fails from the next time this tab opens a page. */
export async function breakLoading(page: Page): Promise<void> {
  await page.addInitScript(() => {
    IDBObjectStore.prototype.get = () => {
      throw new DOMException("Broken by the test", "UnknownError");
    };
  });
}

/** Every save fails from now on. Returns a function that repairs saving. */
export async function breakSaving(page: Page): Promise<() => Promise<void>> {
  const realPut = await page.evaluateHandle(() => IDBObjectStore.prototype.put);

  await page.evaluate(() => {
    IDBObjectStore.prototype.put = () => {
      throw new DOMException("Broken by the test", "QuotaExceededError");
    };
  });

  return () =>
    page.evaluate((put) => {
      IDBObjectStore.prototype.put = put;
    }, realPut);
}
