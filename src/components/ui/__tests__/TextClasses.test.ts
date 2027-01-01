import { toneClasses, variantClasses } from '../Text';

describe('Text variant classes', () => {
  it('keeps the variant when nothing overrides it', () => {
    expect(variantClasses('body')).toBe('text-body font-sans');
  });

  it('drops the variant weight or size that className sets', () => {
    expect(variantClasses('body', 'font-bold text-title')).toBe('');
    expect(variantClasses('small', 'font-semibold')).toBe('text-small');
    expect(variantClasses('caption', 'text-muted uppercase')).toBe('text-caption font-medium');
  });
});

describe('Text tone classes', () => {
  it('leaves the colour to className when it sets one', () => {
    expect(toneClasses('primary', 'font-semibold text-on-ink')).toBe('');
    expect(toneClasses('muted', 'font-semibold')).toBe('text-muted');
  });

  it('drops text-primary for the ink on yellow, so dark mode keeps dark ink (R3L-14)', () => {
    expect(toneClasses('primary', 'font-bold text-small text-on-accent')).toBe('');
    expect(toneClasses('primary', 'text-on-ink-muted')).toBe('');
    // A size class is not a colour.
    expect(toneClasses('primary', 'text-stat')).toBe('text-primary');
  });
});
