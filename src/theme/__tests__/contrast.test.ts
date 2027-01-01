import { clients } from '../../../clients';

import { BASE_TOKENS } from '../tokens';
import { contrastRatio, inkOn } from '../contrast';

describe('inkOn', () => {
  it('puts dark ink on the yellow and light ink on dark brand colours', () => {
    const dark = BASE_TOKENS.light['--text-primary'];
    const light = BASE_TOKENS.dark['--text-primary'];
    expect(inkOn('#FFDA08')).toBe(dark);
    expect(inkOn('#2F4FD8')).toBe(light);
    expect(inkOn('#1C1A17')).toBe(light);
  });

  it('passes 4.5:1 on every brand swatch', () => {
    for (const fill of ['#FFDA08', '#2F4FD8', '#1B7F45', '#6B3FD1', '#C62828', '#1C1A17']) {
      expect(contrastRatio(inkOn(fill), fill)).toBeGreaterThanOrEqual(4.5);
    }
  });
});

describe('ink on the accent in every client theme (R3L-14)', () => {
  it.each(Object.entries(clients))(
    '%s: --text-on-accent is the side inkOn picks, both themes',
    (_, config) => {
      for (const scheme of ['light', 'dark'] as const) {
        const { primary, onAccent } = config.accent[scheme];
        expect(contrastRatio(onAccent, primary)).toBeGreaterThanOrEqual(4.5);
        // Same side (dark or light ink) as inkOn, so a theme never flips it.
        expect(contrastRatio(onAccent, inkOn(primary))).toBeLessThan(1.5);
      }
    },
  );
});
