import {
  GENERAL_COLOURS,
  SUBJECT_COLOURS,
  SUBJECT_INK,
  subjectColour,
  subjectKind,
} from '../subjects';

function luminance(hex: string): number {
  const [r, g, b] = [1, 3, 5].map((i) => {
    const c = parseInt(hex.slice(i, i + 2), 16) / 255;
    return c <= 0.03928 ? c / 12.92 : ((c + 0.055) / 1.055) ** 2.4;
  });
  return 0.2126 * r! + 0.7152 * g! + 0.0722 * b!;
}

describe('subject colours', () => {
  it('keeps white text readable on every banner (4.5:1)', () => {
    for (const colour of [...Object.values(SUBJECT_COLOURS), ...GENERAL_COLOURS]) {
      const ratio = (luminance(SUBJECT_INK) + 0.05) / (luminance(colour) + 0.05);
      expect({ colour, ok: ratio >= 4.5 }).toEqual({ colour, ok: true });
    }
  });

  it('places common subject names', () => {
    expect(subjectKind('Mathematics')).toBe('maths');
    expect(subjectKind('Science')).toBe('science');
    expect(subjectKind('Physics')).toBe('physics');
    expect(subjectKind('English')).toBe('english');
    expect(subjectKind('Marathi')).toBe('language');
    expect(subjectKind('History & Civics')).toBe('social');
    expect(subjectKind('Computer Applications')).toBe('computer');
    expect(subjectKind('Drawing')).toBe('general');
  });

  it('gives an unknown subject the same colour every time', () => {
    expect(subjectColour('Drawing')).toBe(subjectColour('drawing'));
    expect(GENERAL_COLOURS).toContain(subjectColour('Drawing'));
  });
});
