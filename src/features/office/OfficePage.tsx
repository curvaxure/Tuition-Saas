// Page pieces shared by the Office staff and Centre head screens (canvas
// A-* and W-A-* boards): the scrolling page, eyebrow headings, the section
// row with its link, and a link-styled button.
import type { ReactNode } from 'react';
import { Pressable, ScrollView, View, type ScrollViewProps } from 'react-native';

import { Text } from '@/components/ui';
import { cn } from '@/lib/cn';

/**
 * Canvas phone .scroll (8/16/28 padding, 12 gap) and web .main (24/32/40
 * padding, 18 gap; the top bar above already holds the page's top).
 */
export function OfficePage({
  children,
  narrow = false,
  ...rest
}: {
  children: ReactNode;
  /** Forms and single records: the canvas .reading column (720). */
  narrow?: boolean;
} & Omit<ScrollViewProps, 'children'>) {
  return (
    <ScrollView
      contentContainerClassName={cn(
        'w-full self-center gap-3 px-4 pb-7 pt-2 tablet:gap-4.5 tablet:px-8 tablet:pb-10 tablet:pt-3.5',
        narrow ? 'max-w-reading' : 'max-w-content',
      )}
      {...rest}
    >
      {children}
    </ScrollView>
  );
}

/** Canvas .eyebrow: 12/16 bold uppercase muted, 10 above (none with `flush`). */
export function Eyebrow({ children, flush = false }: { children: string; flush?: boolean }) {
  return (
    <Text
      accessibilityRole="header"
      variant="eyebrow"
      tone="muted"
      className={cn('mx-0.5', !flush && 'mt-2.5')}
    >
      {children}
    </Text>
  );
}

/** Canvas .link: 14 semibold in the primary-as-text colour. */
export function LinkButton({
  label,
  onPress,
  accessibilityLabel,
}: {
  label: string;
  onPress: () => void;
  accessibilityLabel?: string;
}) {
  return (
    <Pressable
      accessibilityRole="link"
      accessibilityLabel={accessibilityLabel ?? label}
      hitSlop={10}
      onPress={onPress}
      className="hover:opacity-80 active:opacity-70"
    >
      <Text variant="label" tone="accent">
        {label}
      </Text>
    </Pressable>
  );
}

/** Canvas .sec: an eyebrow on the left and a link on the right. */
export function SectionRow({
  title,
  link,
}: {
  title: string;
  link?: { label: string; onPress: () => void; accessibilityLabel?: string };
}) {
  return (
    <View className="mt-1.5 flex-row items-center justify-between gap-2">
      <Eyebrow flush>{title}</Eyebrow>
      {link ? <LinkButton {...link} /> : null}
    </View>
  );
}
