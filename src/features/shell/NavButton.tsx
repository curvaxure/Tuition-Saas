import type { ComponentRef, Ref } from 'react';
import { useTranslation } from 'react-i18next';
import { Pressable, View, type PressableProps } from 'react-native';

import { Icon, Text } from '@/components/ui';
import { cn } from '@/lib/cn';

import type { NavItem } from './navConfig';

type NavButtonProps = Omit<PressableProps, 'children'> & {
  item: NavItem;
  active: boolean;
  variant: 'tab' | 'side';
  /** Side nav collapsed to icons. */
  compact?: boolean;
  /** Six tabs in the bar: narrower pill and 11 px labels (canvas .tabs.t6). */
  dense?: boolean;
  /** Passed by TabTrigger asChild; we use `active` instead. */
  isFocused?: boolean;
  /** TabTrigger asChild passes a row layout; the button sets its own. */
  style?: unknown;
  ref?: Ref<ComponentRef<typeof Pressable>>;
  className?: string;
};

/** One menu entry: a bottom-bar tab on phones, a side-nav row on wide screens. */
export function NavButton({
  item,
  active,
  variant,
  compact = false,
  dense = false,
  isFocused: _isFocused,
  style: _style,
  className,
  ref,
  ...rest
}: NavButtonProps) {
  const { t } = useTranslation();
  const label = t(`nav.${item.label}`);

  if (variant === 'tab') {
    // Canvas .tab: icon in a 56 x 32 pill (radius 16), yellow when on; 12/16
    // semibold label, muted when off and ink when on; 4 gap, 4 top and bottom.
    return (
      <Pressable
        ref={ref}
        accessibilityRole="tab"
        accessibilityLabel={label}
        aria-selected={active}
        className={cn('min-w-0 flex-1 items-center gap-1 py-1', className)}
        {...rest}
      >
        <View
          className={cn(
            'h-8 items-center justify-center rounded-2xl',
            dense ? 'w-12' : 'w-14',
            active && 'bg-accent',
          )}
          collapsable={false}
        >
          <Icon icon={item.icon} size={22} tone={active ? 'onAccent' : 'muted'} />
        </View>
        <Text
          tone={active ? 'primary' : 'muted'}
          numberOfLines={1}
          className={cn('font-semibold', dense ? 'text-micro' : 'text-caption')}
        >
          {label}
        </Text>
      </Pressable>
    );
  }

  // Canvas .nav: 44 high, radius 12, 12 side padding, 12 gap, 14/18
  // semibold ink2 label; the page that is open is yellow with ink text.
  const tone = active ? 'onAccent' : 'secondary';

  return (
    <Pressable
      ref={ref}
      accessibilityRole="link"
      accessibilityLabel={label}
      aria-selected={active}
      className={cn(
        'min-h-11 flex-row items-center gap-3 rounded-lg px-3',
        compact && 'justify-center px-0',
        active ? 'bg-accent' : 'hover:bg-subtle active:bg-subtle',
        className,
      )}
      {...rest}
    >
      <Icon icon={item.icon} tone={tone} />
      {compact ? null : (
        <Text variant="label" tone={tone} numberOfLines={1} className="flex-1">
          {label}
        </Text>
      )}
    </Pressable>
  );
}
