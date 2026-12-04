import "server-only";

/** Read the wall clock from server code without making React render code impure. */
export function getCurrentTimeMs(): number {
  return Date.now();
}
