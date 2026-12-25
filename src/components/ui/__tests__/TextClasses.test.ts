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
});
