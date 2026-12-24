// Subject colours for the Classroom-style banners (owner request 2026-12-15:
// "for subject do like google classroom, not just colour but some graphics").
// Each colour carries white text at 4.5:1 or more (checked in
// src/theme/__tests__/subjects.test.ts), so banners look the same in light
// and dark themes. The only hex values outside tokens.ts.

export type SubjectKind =
  | 'maths'
  | 'physics'
  | 'chemistry'
  | 'biology'
  | 'science'
  | 'english'
  | 'language'
  | 'social'
  | 'computer'
  | 'general';

/** Text and art on a subject banner. */
export const SUBJECT_INK = '#FFFFFF';

export const SUBJECT_COLOURS: Record<Exclude<SubjectKind, 'general'>, string> = {
  maths: '#1D4ED8',
  physics: '#4338CA',
  chemistry: '#A21CAF',
  biology: '#15803D',
  science: '#0F766E',
  english: '#C2410C',
  language: '#B45309',
  social: '#9A3412',
  computer: '#334155',
};

/** For subjects the app cannot place: picked by the name, so it never changes. */
export const GENERAL_COLOURS = ['#0E7490', '#7C3AED', '#BE123C', '#4D7C0F', '#1E40AF'] as const;

const KEYWORDS: [SubjectKind, RegExp][] = [
  ['maths', /math|algebra|geometry|arithmetic|statistic|ganit/i],
  ['physics', /physic/i],
  ['chemistry', /chemi/i],
  ['biology', /biolog|botany|zoology|life science/i],
  ['science', /science|evs|environment/i],
  ['english', /english|grammar|literature/i],
  ['language', /hindi|marathi|sanskrit|urdu|gujarati|kannada|tamil|telugu|french|german|language/i],
  ['social', /history|geograph|civics|social|economic|political|sst/i],
  ['computer', /computer|coding|program|informatics|\bit\b|ict/i],
];

export function subjectKind(name: string): SubjectKind {
  return KEYWORDS.find(([, pattern]) => pattern.test(name))?.[0] ?? 'general';
}

export function subjectColour(name: string): string {
  const kind = subjectKind(name);
  if (kind !== 'general') return SUBJECT_COLOURS[kind];
  let hash = 0;
  for (const char of name.toLowerCase()) hash = (hash * 31 + char.charCodeAt(0)) >>> 0;
  return GENERAL_COLOURS[hash % GENERAL_COLOURS.length] ?? GENERAL_COLOURS[0];
}
