// WCAG contrast helpers for colours known only at runtime (a centre's brand
// colour), so text laid on them stays readable in both themes.
import { BASE_TOKENS } from './tokens';

/** Relative luminance of a #RRGGBB colour (WCAG 2). */
export function luminance(hex: string): number {
  const [r = 0, g = 0, b = 0] = [1, 3, 5].map((i) => {
    const c = parseInt(hex.slice(i, i + 2), 16) / 255;
    return c <= 0.03928 ? c / 12.92 : ((c + 0.055) / 1.055) ** 2.4;
  });
  return 0.2126 * r + 0.7152 * g + 0.0722 * b;
}

/** Contrast ratio of two #RRGGBB colours (1 to 21). */
export function contrastRatio(a: string, b: string): number {
  const [hi = 0, lo = 0] = [luminance(a), luminance(b)].sort((x, y) => y - x);
  return (hi + 0.05) / (lo + 0.05);
}

/**
 * Text and icon colour for a fill: the light theme's ink or the dark
 * theme's, whichever reads better on it. The same in both themes, because
 * the fill (a brand colour, the yellow) does not change with the theme.
 */
export function inkOn(fill: string): string {
  const dark = BASE_TOKENS.light['--text-primary'];
  const light = BASE_TOKENS.dark['--text-primary'];
  return contrastRatio(dark, fill) >= contrastRatio(light, fill) ? dark : light;
}
