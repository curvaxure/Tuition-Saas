// Names and titles without invisible characters. Mirror of src/lib/text.ts
// (the app's forms); src/lib/__tests__/text.test.ts checks both agree.
// A name of only zero-width spaces looked blank but passed
// `.trim().min(1)` (2026-12-30).
import { z } from 'npm:zod@4';

// Zero-width space, word joiner, BOM, soft hyphen, direction marks and
// overrides, combining grapheme joiner, Hangul fillers, blank braille cell.
// The zero-width joiner and non-joiner stay between letters (Indian
// scripts and emoji use them) and are only trimmed from the ends.
const INVISIBLE =
  /[\u00AD\u034F\u061C\u115F\u1160\u17B4\u17B5\u180B-\u180E\u200B\u200E\u200F\u202A-\u202E\u2060-\u206F\u2800\u3164\uFEFF\uFFA0]/g;
const EDGES = /^[\s\u200C\u200D]+|[\s\u200C\u200D]+$/g;

/** Drops invisible characters, then spaces and joiners at both ends. */
export function cleanText(text: string): string {
  return text.replace(INVISIBLE, '').replace(EDGES, '');
}

/** `z.string().trim()` that also drops invisible characters. */
export const cleanString = () => z.string().overwrite(cleanText);
