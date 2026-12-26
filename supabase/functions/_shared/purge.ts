// Helpers for purge-files (closed-centre purge), kept apart so Jest can
// test them.

/** Same length and every character equal, without stopping early. */
export function sameSecret(a: string, b: string): boolean {
  if (a.length !== b.length || a.length === 0) return false;
  let diff = 0;
  for (let i = 0; i < a.length; i++) diff |= a.charCodeAt(i) ^ b.charCodeAt(i);
  return diff === 0;
}

/** R2 answers 204 for a delete, and 404 when the object is already gone. */
export function r2DeleteDone(status: number): boolean {
  return status === 204 || status === 200 || status === 404;
}
