/** Lower case with accents removed, so "Zoë" matches "zoe". */
export function normaliseText(text: string): string {
  return text
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .toLowerCase();
}

/**
 * True when every word of `query` appears in at least one of `fields`
 * (any order, case and accents ignored). An empty query matches all.
 * Digits typed with spaces or dashes ("98 220") also match phone numbers.
 */
export function matchesText(
  query: string,
  fields: readonly (string | null | undefined)[],
): boolean {
  const words = normaliseText(query).split(/\s+/).filter(Boolean);
  if (!words.length) return true;
  const present = fields.filter((field): field is string => Boolean(field));
  const haystack = present.map(normaliseText).join('\n');
  if (words.every((word) => haystack.includes(word))) return true;
  const digits = query.replace(/\D/g, '');
  return (
    digits.length >= 3 &&
    digits.length < query.trim().length &&
    present.some((field) => field.replace(/\D/g, '').includes(digits))
  );
}
