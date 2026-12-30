// Text for PDFs drawn with pdf-lib's standard fonts (receipts, report
// cards, invoices, report exports). Those fonts encode only WinAnsi
// (Latin-1), and pdf-lib cannot shape Indian scripts, so:
//   - Latin-1 text is kept exactly as it is;
//   - Indian-script text (Devanagari, Bengali, Gurmukhi, Gujarati, Odia,
//     Tamil, Telugu, Kannada, Malayalam) is written in Latin letters
//     ("आरव शर्मा" → "Aarav Sharma" style, simplified, no accents);
//   - other Latin letters lose their accents ("Ś" → "S");
//   - anything else (another script, an emoji) becomes "?".
// Until a shaped Unicode font is embedded, Indian-script names print in
// Latin only (specs 18-fees-backend.md and 32-report-cards.md).
// Long text wraps inside its column (long words are broken) and can shrink
// to fit. Pure code: tested with Jest (src/services/__tests__/pdfText.test.ts).
import type { PDFFont } from 'npm:pdf-lib@1.17.1';

/** Characters the standard fonts draw: printable ASCII and Latin-1. */
const DRAWABLE = /^[\x20-\x7E\xA0-\xFF]$/;

// Indian scripts share one layout (ISCII order), each in a 128-character
// block; letters are read by their place in the block.
interface Script {
  start: number;
  /** Hindi-style scripts drop the final "a" of a word ("Amit", not "Amita"). */
  dropFinalA: boolean;
}

const SCRIPTS: Script[] = [
  { start: 0x0900, dropFinalA: true }, // Devanagari (Hindi, Marathi, ...)
  { start: 0x0980, dropFinalA: true }, // Bengali, Assamese
  { start: 0x0a00, dropFinalA: true }, // Gurmukhi (Punjabi)
  { start: 0x0a80, dropFinalA: true }, // Gujarati
  { start: 0x0b00, dropFinalA: true }, // Odia
  { start: 0x0b80, dropFinalA: false }, // Tamil
  { start: 0x0c00, dropFinalA: false }, // Telugu
  { start: 0x0c80, dropFinalA: false }, // Kannada
  { start: 0x0d00, dropFinalA: false }, // Malayalam
];

function scriptOf(code: number): Script | undefined {
  return SCRIPTS.find((script) => code >= script.start && code < script.start + 0x80);
}

// Consonants (place in block → Latin), each with an inherent "a".
// prettier-ignore
const CONSONANTS: Record<number, string> = {
  0x15: 'k', 0x16: 'kh', 0x17: 'g', 0x18: 'gh', 0x19: 'n',
  0x1a: 'ch', 0x1b: 'chh', 0x1c: 'j', 0x1d: 'jh', 0x1e: 'ny',
  0x1f: 't', 0x20: 'th', 0x21: 'd', 0x22: 'dh', 0x23: 'n',
  0x24: 't', 0x25: 'th', 0x26: 'd', 0x27: 'dh', 0x28: 'n', 0x29: 'n',
  0x2a: 'p', 0x2b: 'ph', 0x2c: 'b', 0x2d: 'bh', 0x2e: 'm',
  0x2f: 'y', 0x30: 'r', 0x31: 'r', 0x32: 'l', 0x33: 'l', 0x34: 'zh',
  0x35: 'v', 0x36: 'sh', 0x37: 'sh', 0x38: 's', 0x39: 'h',
  // Letters with a dot below (nukta), as single characters.
  0x58: 'q', 0x59: 'kh', 0x5a: 'gh', 0x5b: 'z', 0x5c: 'r', 0x5d: 'rh', 0x5e: 'f', 0x5f: 'y',
};

// A consonant followed by the dot below (nukta).
const NUKTA: Record<string, string> = { k: 'q', j: 'z', ph: 'f', d: 'r', dh: 'rh' };

// Vowels written on their own.
// prettier-ignore
const VOWELS: Record<number, string> = {
  0x04: 'a', 0x05: 'a', 0x06: 'aa', 0x07: 'i', 0x08: 'i', 0x09: 'u', 0x0a: 'u',
  0x0b: 'ri', 0x0c: 'li', 0x0d: 'e', 0x0e: 'e', 0x0f: 'e', 0x10: 'ai',
  0x11: 'o', 0x12: 'o', 0x13: 'o', 0x14: 'au', 0x60: 'ri', 0x61: 'li',
};

// Vowel signs written after a consonant (they replace its "a").
// prettier-ignore
const SIGNS: Record<number, string> = {
  0x3e: 'a', 0x3f: 'i', 0x40: 'i', 0x41: 'u', 0x42: 'u', 0x43: 'ri', 0x44: 'ri',
  0x45: 'e', 0x46: 'e', 0x47: 'e', 0x48: 'ai', 0x49: 'o', 0x4a: 'o', 0x4b: 'o',
  0x4c: 'au', 0x62: 'li', 0x63: 'li',
};

// Malayalam letters that end a syllable (chillu): no "a" after them.
// prettier-ignore
const DEAD: Record<number, string> = {
  0x7a: 'n', 0x7b: 'n', 0x7c: 'r', 0x7d: 'l', 0x7e: 'l', 0x7f: 'k',
};

const VIRAMA = 0x4d;
const NUKTA_SIGN = 0x3c;

// One written syllable: a consonant (or a vowel on its own) with its vowel.
interface Unit {
  consonant: string;
  /** The vowel written after it ('' when none). */
  vowel: string;
  /** Still has its inherent "a" (no vowel sign, no virama). */
  schwa: boolean;
  /** Joined to the consonant before it by a virama ("kr" in "Vikram"). */
  joined: boolean;
  /** Killed by a virama (the first consonant of a cluster). */
  killed: boolean;
  /** Nasal or "h" after it, or other letters that close the syllable. */
  coda: string;
}

function hasVowel(unit: Unit | undefined): boolean {
  return Boolean(unit && (unit.schwa || unit.vowel));
}

/**
 * Hindi-style scripts do not say every inherent "a": the last one of a
 * word ("Amit", but "Chandra" after a cluster), and one between two
 * single consonants that both carry vowels ("Kamla", "Balram"). Simplified;
 * names in a compound may still keep an extra "a".
 */
function dropSilentA(units: Unit[]): void {
  const syllables = units.filter(hasVowel).length;
  const last = units[units.length - 1];
  if (last && last.schwa && !last.coda && !last.joined && syllables > 1) last.schwa = false;
  for (let i = units.length - 2; i >= 1; i -= 1) {
    const unit = units[i]!;
    const next = units[i + 1];
    if (
      unit.schwa &&
      unit.consonant &&
      !unit.joined &&
      !unit.coda &&
      hasVowel(units[i - 1]) &&
      next?.consonant &&
      !next.joined &&
      !next.killed &&
      hasVowel(next)
    ) {
      unit.schwa = false;
    }
  }
}

const TAMIL = 0x0b80;
const TAMIL_VOICED: Record<string, string> = { k: 'g', ch: 's', t: 'd', p: 'b' };

/** Tamil writes k/g, p/b, ... with one letter: between vowels it is voiced ("Murugan"). */
function voiceTamil(units: Unit[]): void {
  for (let i = 1; i < units.length; i += 1) {
    const unit = units[i]!;
    const voiced = TAMIL_VOICED[unit.consonant];
    if (voiced && !unit.joined && hasVowel(units[i - 1]) && hasVowel(unit)) {
      unit.consonant = voiced;
    }
  }
}

/** One word of Indian-script text in Latin letters, capitalised. */
function transliterateWord(chars: number[], script: Script): string {
  const units: Unit[] = [];
  const current = () => units[units.length - 1];
  const add = (consonant: string, vowel: string, schwa: boolean) => {
    const before = current();
    units.push({
      consonant,
      vowel,
      schwa,
      joined: Boolean(consonant && before?.killed),
      killed: false,
      coda: '',
    });
  };
  for (const code of chars) {
    const place = code - script.start;
    const unit = current();
    if (place === VIRAMA) {
      if (unit?.consonant && unit.schwa) {
        unit.schwa = false;
        unit.killed = true;
      }
    } else if (place === NUKTA_SIGN) {
      const changed = unit && NUKTA[unit.consonant];
      if (unit && changed) unit.consonant = changed;
    } else if (CONSONANTS[place]) {
      add(CONSONANTS[place], '', true);
    } else if (SIGNS[place]) {
      if (unit?.consonant && unit.schwa && !unit.coda) {
        unit.schwa = false;
        unit.vowel = SIGNS[place];
      } else {
        add('', SIGNS[place], false);
      }
    } else if (VOWELS[place]) {
      add('', VOWELS[place], false);
    } else if (DEAD[place]) {
      add(DEAD[place], '', false);
    } else if (place === 0x01 || place === 0x02 || place === 0x70 || place === 0x03) {
      // Candrabindu, anusvara, Gurmukhi tippi: a nasal; visarga: "h".
      const sound = place === 0x03 ? 'h' : 'n';
      if (unit) unit.coda += sound;
      else add('', sound, false);
    } else if (place === 0x50) {
      add('', 'om', false);
    } else if (place >= 0x66 && place <= 0x6f) {
      add('', String(place - 0x66), false);
    }
    // Other marks (length marks, gemination, stress) add nothing.
  }
  if (script.dropFinalA) dropSilentA(units);
  if (script.start === TAMIL) voiceTamil(units);
  const out = units
    .map((unit) => unit.consonant + (unit.schwa ? 'a' : unit.vowel) + unit.coda)
    .join('');
  return out ? out[0]!.toUpperCase() + out.slice(1) : '';
}

/** Indian-script runs in Latin letters; everything else as it is. */
export function transliterateIndic(text: string): string {
  let out = '';
  let word: number[] = [];
  let script: Script | undefined;
  const end = () => {
    if (script && word.length) out += transliterateWord(word, script);
    word = [];
    script = undefined;
  };
  for (const char of text) {
    const code = char.codePointAt(0)!;
    // Danda and double danda (shared by all the scripts): a full stop.
    if (code === 0x0964 || code === 0x0965) {
      end();
      out += '.';
      continue;
    }
    // Zero-width joiners only shape the letters around them.
    if (code === 0x200c || code === 0x200d) continue;
    const found = scriptOf(code);
    if (found) {
      if (script && script !== found) end();
      script = found;
      word.push(code);
    } else {
      end();
      out += char;
    }
  }
  end();
  return out;
}

/**
 * Text the standard PDF fonts can draw. Latin-1 is kept as it is; Indian
 * scripts are written in Latin letters; accents outside Latin-1 are
 * dropped; anything else becomes "?". Never throws.
 */
export function pdfSafe(text: string): string {
  const prepared = transliterateIndic(
    String(text ?? '')
      .replace(/[‘’]/g, "'")
      .replace(/[“”]/g, '"')
      .replace(/[–—]/g, '-')
      .replace(/₹/g, 'Rs.')
      .replace(/…/g, '...')
      .replace(/[\t\u00A0\u2000-\u200B\u202F\u205F\u3000]/g, ' '),
  );
  let out = '';
  for (const char of prepared) {
    if (char === '\n' || char === '\r' || DRAWABLE.test(char)) {
      out += char;
      continue;
    }
    // "Ś" → "S": the letter without its accent, when that is drawable.
    const bare = char.normalize('NFD').replace(/[\u0300-\u036f]/g, '');
    if (bare && [...bare].every((c) => DRAWABLE.test(c))) out += bare;
    else if (/^\p{M}$/u.test(char))
      continue; // a stray accent mark
    else out += '?';
  }
  return out;
}

/** Splits a word wider than `width` into pieces that fit. */
function breakWord(word: string, font: PDFFont, size: number, width: number): string[] {
  const pieces: string[] = [];
  let piece = '';
  for (const char of word) {
    if (piece && font.widthOfTextAtSize(piece + char, size) > width) {
      pieces.push(piece);
      piece = char;
    } else {
      piece += char;
    }
  }
  if (piece) pieces.push(piece);
  return pieces;
}

/** Splits text into lines that fit `width` points (long words are broken). */
export function wrap(text: string, font: PDFFont, size: number, width: number): string[] {
  const lines: string[] = [];
  for (const paragraph of pdfSafe(text).split(/\r?\n/)) {
    let line = '';
    for (const word of paragraph.split(/\s+/).filter(Boolean)) {
      const next = line ? `${line} ${word}` : word;
      if (font.widthOfTextAtSize(next, size) <= width) {
        line = next;
        continue;
      }
      if (line) lines.push(line);
      if (font.widthOfTextAtSize(word, size) <= width) {
        line = word;
      } else {
        const pieces = breakWord(word, font, size, width);
        lines.push(...pieces.slice(0, -1));
        line = pieces[pieces.length - 1] ?? '';
      }
    }
    if (line) lines.push(line);
  }
  return lines;
}

/** The line with "..." at the end, cut so that it fits `width`. */
function withEllipsis(line: string, font: PDFFont, size: number, width: number): string {
  let cut = line;
  while (cut && font.widthOfTextAtSize(`${cut}...`, size) > width) cut = cut.slice(0, -1);
  return `${cut.trimEnd()}...`;
}

export interface Fitted {
  lines: string[];
  size: number;
}

/**
 * Text for a column: wrapped to `width`, at `size` or smaller (down to
 * `minSize`) so it takes at most `maxLines` lines; if it still does not
 * fit, the last line ends with "...". Every line fits `width`.
 */
export function fitText(
  text: string,
  font: PDFFont,
  options: { size: number; width: number; maxLines: number; minSize?: number },
): Fitted {
  const { width, maxLines } = options;
  const minSize = Math.min(options.minSize ?? 7, options.size);
  for (let size = options.size; size >= minSize; size -= 0.5) {
    const lines = wrap(text, font, size, width);
    if (lines.length <= maxLines) return { lines, size };
  }
  const lines = wrap(text, font, minSize, width);
  const kept = lines.slice(0, maxLines);
  if (lines.length > maxLines && kept.length > 0) {
    kept[kept.length - 1] = withEllipsis(kept[kept.length - 1]!, font, minSize, width);
  }
  return { lines: kept, size: minSize };
}
