import { View } from 'react-native';

import type { LucideIcon } from 'lucide-react-native';

import type { TokenName } from '@/theme/tokens';
import { useTheme } from '@/theme/ThemeProvider';

export type IconTone =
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
  | 'onInkMuted'
  | 'accentFill';

/**
 * 16 inline with text, 20 in buttons, rows and the side nav, 22 in the tab
 * bar pill and top-bar buttons (canvas), 18 in small buttons, 24 large;
 * 30 in the 64 px auth tile and 44 in the 96 px state tiles (canvas).
 */
export type IconSize = 16 | 18 | 20 | 22 | 24 | 30 | 44;

const toneToken: Record<IconTone, TokenName> = {
  primary: '--text-primary',
  secondary: '--text-secondary',
  muted: '--text-muted',
  accent: '--accent-primary-text',
  onAccent: '--text-on-accent',
  accent2: '--accent-secondary-text',
  onAccent2: '--text-on-secondary',
  onInk: '--bg-base',
  onInkMuted: '--border-strong',
  accent3: '--accent-tertiary-text',
  info: '--state-info',
  error: '--state-error',
  success: '--state-success',
  warning: '--state-warning',
  // White on the ink fill (canvas .btn.ink, .toast).
  // The yellow itself, only on the ink fill (canvas logo tiles), never on white.
  accentFill: '--accent-primary',
};

export interface IconProps {
  icon: LucideIcon;
  size?: IconSize;
  tone?: IconTone;
}

/** Decorative by default; give the surrounding control the accessible label. */
export function Icon({ icon: Glyph, size = 20, tone = 'primary' }: IconProps) {
  const { colors } = useTheme();
  // aria-hidden on a View works on every platform; on the SVG itself the
  // native-only accessibility props leak into the web DOM as unknown props.
  return (
    <View aria-hidden>
      <Glyph size={size} color={colors[toneToken[tone]]} strokeWidth={2} />
    </View>
  );
}
