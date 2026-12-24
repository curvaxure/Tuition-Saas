import { Text as RNText, type TextProps as RNTextProps } from 'react-native';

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
  | 'accent3'
  | 'info'
  | 'error'
  | 'success'
  | 'warning'
  | 'inverse';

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
  accent3: 'text-accent3',
  info: 'text-info',
  error: 'text-error',
  success: 'text-success',
  warning: 'text-warning',
  inverse: 'text-inverse',
};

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
      className={cn(variantClass[variant], toneClass[tone], mono && 'font-mono', className)}
      style={[numeric ? { fontVariant: ['tabular-nums'] } : null, style]}
      // Phones set to large text still grow it, but not past what the layouts hold.
      maxFontSizeMultiplier={1.2}
      {...rest}
    />
  );
}

export function Heading({ variant = 'title', ...rest }: TextProps) {
  return <Text accessibilityRole="header" variant={variant} {...rest} />;
}
