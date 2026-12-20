/**
 * Reads a displayable message from a caught value, or returns `fallback`.
 *
 * Why not `error instanceof Error`: Redux Toolkit serializes thunk errors, so
 * `.unwrap()` throws a plain `{ name, message, stack }` object. The instanceof
 * check is false for it, and the real message would be lost.
 */
export function getErrorMessage(error: unknown, fallback: string): string {
  if (typeof error !== "object" || error === null) return fallback;
  if (!("message" in error) || typeof error.message !== "string") {
    return fallback;
  }
  return error.message.trim() === "" ? fallback : error.message;
}
