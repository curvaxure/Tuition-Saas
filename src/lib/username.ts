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

/** True when what was typed is an email address (Centre heads and platform staff). */
export function isEmailLogin(input: string): boolean {
  return /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(input.trim());
}

/**
 * Supabase Auth needs an email, so each username login has an internal
 * address that never receives mail: {username}@{centre code}.login.{appDomain}
 * (SaaS: usernames are unique within a centre). An email typed instead is
 * used as it is (a Centre head who signed up, platform staff).
 */
export function loginEmail(username: string, centreCode: string, appDomain: string): string {
  if (isEmailLogin(username)) return username.trim().toLowerCase();
  return `${normaliseUsername(username)}@${centreCode.trim().toLowerCase()}.login.${appDomain}`;
}
