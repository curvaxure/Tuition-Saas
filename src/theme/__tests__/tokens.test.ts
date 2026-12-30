import { clients } from '../../../clients/index.ts';
import { BASE_TOKENS, TOKEN_NAMES, themeTokens } from '../tokens';

describe('theme tokens', () => {
  it('defines every token in both schemes', () => {
    for (const scheme of ['light', 'dark'] as const) {
      expect(Object.keys(BASE_TOKENS[scheme]).sort()).toEqual([...TOKEN_NAMES].sort());
    }
  });

  it('applies the client accent for the scheme', () => {
    const accent = clients.demo.accent.dark;
    const tokens = themeTokens('dark', accent);
    expect(tokens['--accent-primary-text']).toBe(accent.primaryText);
    expect(tokens['--focus-ring']).toBe(accent.primaryText);
    expect(tokens['--bg-base']).toBe(BASE_TOKENS.dark['--bg-base']);
  });

  it('keeps the secondary colour readable in both schemes (WCAG AA 4.5:1)', () => {
    for (const scheme of ['light', 'dark'] as const) {
      const t = BASE_TOKENS[scheme];
      expect(contrast(t['--accent-secondary-text'], t['--bg-surface'])).toBeGreaterThanOrEqual(4.5);
      expect(
        contrast(t['--accent-secondary-text'], t['--accent-secondary-soft']),
      ).toBeGreaterThanOrEqual(4.5);
      expect(contrast(t['--text-on-secondary'], t['--accent-secondary'])).toBeGreaterThanOrEqual(
        4.5,
      );
      expect(contrast(t['--state-info'], t['--state-info-soft'])).toBeGreaterThanOrEqual(4.5);
      expect(
        contrast(t['--accent-tertiary-text'], t['--accent-tertiary-soft']),
      ).toBeGreaterThanOrEqual(4.5);
      expect(contrast(t['--state-warning'], t['--state-warning-soft'])).toBeGreaterThanOrEqual(4.5);
      expect(contrast(t['--state-success'], t['--state-success-soft'])).toBeGreaterThanOrEqual(4.5);
      expect(contrast(t['--state-error'], t['--state-error-soft'])).toBeGreaterThanOrEqual(4.5);
    }
  });

  it('uses cool graphite greys in dark mode, with no yellow cast', () => {
    const t = BASE_TOKENS.dark;
    const names = [
      '--bg-base',
      '--bg-surface',
      '--bg-subtle',
      '--border-default',
      '--border-strong',
    ];
    for (const name of names) {
      const [r, , b] = [1, 3, 5].map((i) =>
        parseInt(t[name as keyof typeof t].slice(i, i + 2), 16),
      );
      expect(b!).toBeGreaterThanOrEqual(r!);
    }
    expect(t['--bg-base']).toBe('#0E0F11');
    expect(t['--bg-surface']).toBe('#17181B');
  });

  it('keeps the yellow readable on graphite', () => {
    const t = themeTokens('dark', clients.demo.accent.dark);
    expect(contrast(t['--text-on-accent'], t['--accent-primary'])).toBeGreaterThanOrEqual(4.5);
    expect(contrast(t['--accent-primary-text'], t['--accent-primary-soft'])).toBeGreaterThanOrEqual(
      4.5,
    );
    expect(contrast(t['--text-primary'], t['--accent-primary-soft'])).toBeGreaterThanOrEqual(4.5);
    expect(contrast(t['--text-muted'], t['--bg-surface'])).toBeGreaterThanOrEqual(4.5);
  });
});

function luminance(hex: string): number {
  const [r, g, b] = [1, 3, 5].map((i) => {
    const c = parseInt(hex.slice(i, i + 2), 16) / 255;
    return c <= 0.03928 ? c / 12.92 : ((c + 0.055) / 1.055) ** 2.4;
  });
  return 0.2126 * r! + 0.7152 * g! + 0.0722 * b!;
}

function contrast(a: string, b: string): number {
  const [hi, lo] = [luminance(a), luminance(b)].sort((x, y) => y - x);
  return (hi! + 0.05) / (lo! + 0.05);
}
