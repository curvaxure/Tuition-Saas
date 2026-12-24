// jest.mock is hoisted above this import by babel-jest.
import { useFeature } from '../useFeature';

jest.mock('expo-constants', () => ({
  __esModule: true,
  default: {
    expoConfig: {
      extra: {
        clientId: 'demo',
        appDomain: 'tuition.test',
        accent: {
          light: {
            primary: 'a',
            primaryStrong: 'b',
            primarySoft: 'c',
            primaryText: 'd',
            onAccent: 'e',
          },
          dark: {
            primary: 'a',
            primaryStrong: 'b',
            primarySoft: 'c',
            primaryText: 'd',
            onAccent: 'e',
          },
        },
        features: { selfAbsence: true, quizzes: false },
      },
    },
  },
}));

describe('useFeature', () => {
  it('returns the client flag', () => {
    expect(useFeature('selfAbsence')).toBe(true);
    expect(useFeature('quizzes')).toBe(false);
    expect(useFeature('enquiries')).toBe(false);
  });
});
