import { z } from 'zod';

/**
 * Characters that take no space on screen: zero-width space, word joiner,
 * byte order mark, soft hyphen, direction marks and overrides, the
 * combining grapheme joiner, Hangul fillers and the blank braille cell. A
 * name made only of these looked blank but passed `.trim().min(1)` (an
 * enquiry with an empty-looking name, 2026-12-30).
 *
 * The zero-width joiner and non-joiner (U+200C, U+200D) are left inside the
 * text, because Devanagari and other Indian scripts, and emoji, use them
 * between letters; they are only trimmed from the ends.
 */
const INVISIBLE =
  /[\u00AD\u034F\u061C\u115F\u1160\u17B4\u17B5\u180B-\u180E\u200B\u200E\u200F\u202A-\u202E\u2060-\u206F\u2800\u3164\uFEFF\uFFA0]/g;
const EDGES = /^[\s\u200C\u200D]+|[\s\u200C\u200D]+$/g;

/** Drops the invisible characters above (joiners between letters stay). */
export function stripInvisible(text: string): string {
  return text.replace(INVISIBLE, '');
}

/** Drops invisible characters, then spaces and joiners at both ends. */
export function cleanText(text: string): string {
  return stripInvisible(text).replace(EDGES, '');
}

/**
 * `z.string().trim()` that also drops invisible characters, so `.min(1)`
 * after it refuses a blank-looking value and the saved value is clean.
 * Keeps the schema a ZodString, so `.min()`, `.max()`, `.regex()` chain on.
 */
export const cleanString = () => z.string().overwrite(cleanText);
