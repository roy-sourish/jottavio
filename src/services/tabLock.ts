/**
 * Single-writer guard across browser tabs (defect C3).
 *
 * Every page is saved under ONE IndexedDB key, so two tabs that both write
 * overwrite each other: last write wins and the other tab's edits vanish.
 * Only the tab holding this Web Lock may write; any other tab opens read-only.
 *
 * Why a Web Lock and not a flag in localStorage/IndexedDB: the browser releases
 * a Web Lock automatically when the tab closes, navigates away or crashes, so
 * a dead tab can never leave a stale lock behind.
 */
const LOCK_NAME = "jottavio-writer";

/**
 * Tries to become the writer tab. Resolves `true` if this tab got the lock
 * (and keeps it for the rest of its life), `false` if another tab holds it.
 */
export function acquireWriterLock(): Promise<boolean> {
  // Web Locks need a secure context (https or localhost). Without them — an old
  // browser, or http:// on a LAN IP — fall back to the pre-C3 behaviour rather
  // than locking the user out of editing their own notes.
  if (!("locks" in navigator)) return Promise.resolve(true);

  return new Promise<boolean>((resolve) => {
    navigator.locks
      .request(LOCK_NAME, { ifAvailable: true }, async (lock) => {
        if (lock === null) {
          resolve(false); // another tab is the writer
          return;
        }
        resolve(true);
        // Never settle: while this callback is pending, this tab holds the lock.
        await new Promise<never>(() => {});
      })
      .catch((error: unknown) => {
        // Deliberately fail OPEN here (unlike a failed load, which fails safe):
        // a broken lock API is far rarer than two open tabs, and refusing all
        // edits would make the app unusable in that environment.
        console.error("Web Locks request failed; continuing as writer", error);
        resolve(true);
      });
  });
}
