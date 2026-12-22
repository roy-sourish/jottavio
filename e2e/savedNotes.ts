import type { Page } from "@playwright/test";

/**
 * Everything saved in IndexedDB, as JSON text. Reads the database directly, so
 * a test sees what is on disk and not what the app has in memory.
 */
export function savedNotes(page: Page): Promise<string> {
  // This callback runs in the browser, so it can't use anything from this file.
  return page.evaluate(
    () =>
      new Promise<string>((resolve, reject) => {
        const open = indexedDB.open("jottavio-db");

        // Only fires if the app hasn't made its database yet. Cancel, or we would
        // leave an empty one behind that the app can't use.
        open.onupgradeneeded = () => open.transaction?.abort();
        open.onerror = () => reject(new Error("Can't open jottavio-db"));

        open.onsuccess = () => {
          const db = open.result;
          const read = db
            .transaction("pages")
            .objectStore("pages")
            .get("all-pages");
          read.onerror = () => reject(new Error("Can't read the saved pages"));
          read.onsuccess = () => {
            db.close();
            // Nothing saved yet gives undefined, which has no JSON
            resolve(JSON.stringify(read.result ?? []));
          };
        };
      }),
  );
}
