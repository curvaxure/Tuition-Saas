// Usernames are chosen by an Admin or SuperAdmin and kept as typed
// (PUNE-101, riya.s). Same rule as the database: 3-30 characters,
// letters, digits, dot, underscore, hyphen, starting with a letter or
// digit. Sign-in ignores case: the login address uses the lower-cased name.
const USERNAME_PATTERN = /^[a-z0-9][a-z0-9._-]{2,29}$/;

/** Trims and lower-cases what the user typed ("PUNE26001 " → "pune26001"). */
export function normaliseUsername(input: string): string {
  return input.trim().toLowerCase();
}

export function isValidUsername(input: string): boolean {
  return USERNAME_PATTERN.test(normaliseUsername(input));
}

/**
 * Supabase Auth needs an email, so each login has an internal address
 * that never receives mail: {username}@login.{appDomain}.
 */
export function loginEmail(username: string, appDomain: string): string {
  return `${normaliseUsername(username)}@login.${appDomain}`;
}
