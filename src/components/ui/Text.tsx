import { Text as RNText, StyleSheet, type TextProps as RNTextProps } from 'react-native';

import { cn } from '@/lib/cn';

export type TextVariant =
  | 'display'
  | 'page'
  | 'title'
  | 'heading'
  | 'body'
  | 'bodyStrong'
  | 'label'
  | 'small'
  | 'caption'
  | 'eyebrow';

export type TextTone =
  | 'primary'
  | 'secondary'
  | 'muted'
  | 'accent'
  | 'onAccent'
  | 'accent2'
  | 'onAccent2'
  | 'onInk'
  | 'onInkMuted'
  | 'accent3'
  | 'info'
  | 'error'
  | 'success'
  | 'warning'
  | 'onInk'
  | 'onInkMuted';

// Canvas type (design/canvas/shared.css): .display 28/34 700, web .wtop h1
// 24/30 700, .top h1 20/26 700, .h2 17/22 600, body 15/22, .field label and
// .st 14/18 600, .small 13/18, .cap 12/16 500, .eyebrow 12/16 700 uppercase.
const variantClass: Record<TextVariant, string> = {
  display: 'text-display font-bold tracking-display',
  page: 'text-page font-bold tracking-title',
  title: 'text-title font-bold tracking-title',
  heading: 'text-heading font-semibold',
  body: 'text-body font-sans',
  bodyStrong: 'text-body font-semibold',
  label: 'text-label font-semibold',
  small: 'text-small font-sans',
  caption: 'text-caption font-medium',
  eyebrow: 'text-caption font-bold uppercase tracking-eyebrow',
};

const toneClass: Record<TextTone, string> = {
  primary: 'text-primary',
  secondary: 'text-secondary',
  muted: 'text-muted',
  accent: 'text-accent',
  onAccent: 'text-on-accent',
  accent2: 'text-accent2',
  onAccent2: 'text-on-accent2',
  onInk: 'text-on-ink',
  onInkMuted: 'text-on-ink-muted',
  accent3: 'text-accent3',
  info: 'text-info',
  error: 'text-error',
  success: 'text-success',
  warning: 'text-warning',
};

const WEIGHT = /(^|\s)font-(sans|medium|semibold|bold|extrabold)(?=\s|$)/;
const SIZE = /(^|\s)text-(stat|hero|display|title|heading|body|small|caption)(?=\s|$)/;
const COLOUR =
  /(^|\s)text-(primary|secondary|muted|on-accent|accent|on-accent2|accent2|accent3|info|error|success|warning|on-ink|on-ink-muted)(?=\s|$)/;

/** The tone's colour class, unless `className` sets a text colour itself. */
export function toneClasses(tone: TextTone, className?: string): string {
  return className && COLOUR.test(className) ? '' : toneClass[tone];
}

/**
 * The variant's classes, minus its weight or size when `className` sets its
 * own. NativeWind orders utilities alphabetically, so a variant's
 * `font-sans` would otherwise beat a `font-bold` passed in (found in M3).
 */
export function variantClasses(variant: TextVariant, className?: string): string {
  let classes = variantClass[variant];
  if (className && WEIGHT.test(className)) classes = classes.replace(WEIGHT, '');
  if (className && SIZE.test(className)) classes = classes.replace(SIZE, '');
  return classes.trim();
}

const TABULAR = { fontVariant: ['tabular-nums' as const] };

export interface TextProps extends RNTextProps {
  variant?: TextVariant;
  tone?: TextTone;
  /** Tabular figures for money and numbers in tables. */
  numeric?: boolean;
  /** JetBrains Mono for ids such as admission and receipt numbers. */
  mono?: boolean;
  className?: string;
}

export function Text({
  variant = 'body',
  tone = 'primary',
  numeric = false,
  mono = false,
  className,
  style,
  ...rest
}: TextProps) {
  return (
    <RNText
      className={cn(
        variantClasses(variant, className),
        // A colour in className wins over the tone. Both classes on one
        // element do not: NativeWind orders them alphabetically, so the
        // default text-primary beat text-on-accent and dark mode put light
        // text on the yellow (R3L-14).
        toneClasses(tone, className),
        mono && 'font-mono',
        className,
      )}
      // Never an array: on web, NativeWind pushes the class names into a style
      // array, and the React Compiler keeps that array between renders, so a
      // tone that changed (a selected menu item) kept its old colour class too.
      style={numeric || style ? StyleSheet.flatten([numeric ? TABULAR : null, style]) : undefined}
      // Phones set to large text still grow it, but not past what the layouts hold.
      maxFontSizeMultiplier={1.2}
      {...rest}
    />
  );
}

export function Heading({ variant = 'title', ...rest }: TextProps) {
  return <Text accessibilityRole="header" variant={variant} {...rest} />;
}
