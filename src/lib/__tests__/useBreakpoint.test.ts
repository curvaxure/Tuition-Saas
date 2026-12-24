import { breakpointFor } from '../useBreakpoint';

describe('breakpointFor', () => {
  it.each([
    [360, 'phone'],
    [767, 'phone'],
    [768, 'tablet'],
    [1199, 'tablet'],
    [1200, 'desktop'],
  ] as const)('%d px is %s', (width, expected) => {
    expect(breakpointFor(width)).toBe(expected);
  });
});
