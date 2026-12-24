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
  isFocused: _isFocused,
  style: _style,
  className,
  ref,
  ...rest
}: NavButtonProps) {
  const { t } = useTranslation();
  const label = t(`nav.${item.label}`);
  const tone = active ? 'primary' : 'secondary';

  if (variant === 'tab') {
    return (
      <Pressable
        ref={ref}
        accessibilityRole="tab"
        accessibilityLabel={label}
        aria-selected={active}
        className={cn('min-h-14 flex-1 items-center justify-center gap-1 py-1', className)}
        {...rest}
      >
        <View
          className={cn('rounded-2xl px-4 py-1', active && 'bg-accent-soft')}
          collapsable={false}
        >
          <Icon icon={item.icon} size={24} tone={tone} />
        </View>
        <Text
          variant="caption"
          tone={tone}
          numberOfLines={1}
          className={active ? 'font-semibold' : undefined}
        >
          {label}
        </Text>
      </Pressable>
    );
  }

  return (
    <Pressable
      ref={ref}
      accessibilityRole="link"
      accessibilityLabel={label}
      aria-selected={active}
      className={cn(
        'min-h-12 flex-row items-center gap-3 rounded-md px-3',
        compact && 'justify-center px-0',
        active ? 'bg-accent-soft' : 'hover:bg-subtle active:bg-subtle',
        className,
      )}
      {...rest}
    >
      <Icon icon={item.icon} tone={tone} />
      {compact ? null : (
        <Text
          variant="small"
          tone={tone}
          numberOfLines={1}
          className={cn('flex-1', active && 'font-semibold')}
        >
          {label}
        </Text>
      )}
    </Pressable>
  );
}
