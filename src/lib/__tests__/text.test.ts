import {
  cleanString as fnCleanString,
  cleanText as fnCleanText,
} from '../../../supabase/functions/_shared/text';
import { cleanString, cleanText } from '../text';

const ZWSP = '\u200B';
const ZWJ = '\u200D';
const ZWNJ = '\u200C';

describe('cleanText', () => {
  it('turns a name made only of invisible characters into an empty one', () => {
    for (const blank of [
      `${ZWSP}${ZWSP}`,
      `\u2060\uFEFF \u00AD`,
      `\u3164`,
      `\u2800\u2800`,
      `\u200E\u202E${ZWJ}`,
      ` ${ZWNJ} `,
    ]) {
      expect(cleanText(blank)).toBe('');
    }
  });

  it('drops zero-width spaces inside a name and trims the ends', () => {
    expect(cleanText(`  Aa${ZWSP}rav Shah${ZWSP} `)).toBe('Aarav Shah');
  });

  it('keeps joiners between letters (Devanagari, emoji)', () => {
    const marathi = `क्${ZWJ}ष`;
    expect(cleanText(marathi)).toBe(marathi);
    const family = `👨${ZWJ}👩${ZWJ}👧`;
    expect(cleanText(` ${family} `)).toBe(family);
  });

  it('matches the Edge Function copy', () => {
    for (const sample of [`${ZWSP}x${ZWSP}`, ` ${ZWNJ}a${ZWJ}b `, '\u3164', 'Priya']) {
      expect(fnCleanText(sample)).toBe(cleanText(sample));
    }
  });
});

describe('cleanString', () => {
  it('refuses a blank-looking value under min(1) and saves the clean text', () => {
    const name = cleanString().min(1);
    expect(name.safeParse(`${ZWSP}${ZWSP}`).success).toBe(false);
    expect(name.parse(` Ri${ZWSP}ya `)).toBe('Riya');
    expect(fnCleanString().min(1).safeParse(`${ZWSP}`).success).toBe(false);
  });
});
