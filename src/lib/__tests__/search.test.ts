import { matchesText } from '../search';

describe('matchesText', () => {
  it('matches everything for an empty query', () => {
    expect(matchesText('  ', ['Aarav Shah'])).toBe(true);
  });

  it('ignores case, accents and word order', () => {
    expect(matchesText('SHAH aarav', ['Aarav Shah'])).toBe(true);
    expect(matchesText('zoe', ['Zoë Fernandes'])).toBe(true);
  });

  it('needs every word, each in any field', () => {
    expect(matchesText('aarav pune', ['Aarav Shah', 'Pune Central'])).toBe(true);
    expect(matchesText('aarav nashik', ['Aarav Shah', 'Pune Central'])).toBe(false);
  });

  it('skips empty fields', () => {
    expect(matchesText('null', ['Aarav', null, undefined])).toBe(false);
  });

  it('matches phone digits typed with spaces or dashes', () => {
    expect(matchesText('98220 12', ['+91 98220-12345'])).toBe(true);
    expect(matchesText('98 22', ['Room 9', 'Batch 822'])).toBe(false);
  });
});
