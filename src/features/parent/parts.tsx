// Building blocks of the parent screens, drawn to the canvas boards
// (design/canvas/P-*.dc.html, shared.css): the top bar, eyebrow titles,
// cards of rows, icon tiles, stat tiles, the segmented switch and chips.
// Tokens only (ui-context.md).
import { router } from 'expo-router';
import { ArrowLeft, Bell, ChevronRight, type LucideIcon } from 'lucide-react-native';
import { memo, type ReactNode } from 'react';
import { useTranslation } from 'react-i18next';
import { Pressable, ScrollView, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import { FitText, Icon, type IconTone, Text } from '@/components/ui';
import { initials } from '@/components/ui/Avatar';
import { useUnreadCount } from '@/features/notifications/queries';
import { cn } from '@/lib/cn';
import { useBreakpoint } from '@/lib/useBreakpoint';

/** Canvas `.top`: optional back arrow, title with a sub line, the bell. */
export function TopHeader({
  title,
  sub,
  caption,
  big = false,
  back,
  bell = true,
  right,
}: {
  title: string;
  /** Under the title: the child shown (`.sub`). */
  sub?: string;
  /** Above the title: today's date on Home (`.cap`). */
  caption?: string;
  /** Home's larger greeting (24/30). */
  big?: boolean;
  /** Where Back goes when there is no history. */
  back?: string;
  bell?: boolean;
  right?: ReactNode;
}) {
  const { t } = useTranslation();
  const insets = useSafeAreaInsets();
  const wide = useBreakpoint() !== 'phone';
  return (
    <View
      className={cn('flex-row items-center gap-3 px-4 pb-2', wide ? 'pt-6' : 'pt-3.5')}
      style={wide ? undefined : { paddingTop: insets.top + (big ? 18 : 14) }}
    >
      {back ? (
        <Pressable
          accessibilityRole="button"
          accessibilityLabel={t('parent.back')}
          onPress={() => (router.canGoBack() ? router.back() : router.replace(back as never))}
          className="-ml-2 h-10 w-10 items-center justify-center rounded-lg"
        >
          <Icon icon={ArrowLeft} size={24} />
        </Pressable>
      ) : null}
      <View className="min-w-0 flex-1">
        {caption ? (
          <Text variant="caption" tone="muted">
            {caption}
          </Text>
        ) : null}
        <Text
          accessibilityRole="header"
          className={cn('font-bold text-primary', big ? 'text-stat-sm' : 'text-title')}
          numberOfLines={1}
        >
          {title}
        </Text>
        {sub ? (
          <Text variant="small" tone="muted" className="font-medium" numberOfLines={1}>
            {sub}
          </Text>
        ) : null}
      </View>
      {right}
      {bell ? <BellButton /> : null}
    </View>
  );
}

/** The notification bell with its unread count (`.icon-btn` + `.dot`). */
export function BellButton() {
  const { t } = useTranslation();
  const unread = useUnreadCount(true).data ?? 0;
  return (
    <Pressable
      accessibilityRole="button"
      accessibilityLabel={t('parent.notifications', { count: unread })}
      onPress={() => router.push('/notifications')}
      className="h-12 w-12 items-center justify-center rounded-xl hover:bg-subtle active:bg-subtle"
    >
      <Icon icon={Bell} size={24} />
      {unread > 0 ? (
        <View className="absolute right-2 top-2 h-5 items-center justify-center rounded-full bg-ink px-1.5">
          <Text className="font-bold text-badge text-on-ink">
            {unread > 99 ? '99+' : String(unread)}
          </Text>
        </View>
      ) : null}
    </Pressable>
  );
}

/** The scrolling body of a parent screen (`.scroll`: 8 16 28, gap 12). */
export function Body({ children, wide = false }: { children: ReactNode; wide?: boolean }) {
  return (
    <ScrollView className="flex-1" contentContainerClassName="pb-8">
      <View
        className={cn(
          'w-full gap-3 px-4 pt-2',
          wide ? 'max-w-content self-center desktop:px-8' : 'max-w-reading self-center',
        )}
      >
        {children}
      </View>
    </ScrollView>
  );
}

/** Canvas `.eyebrow`: a small upper-case section title. */
export function Eyebrow({ children, flush = false }: { children: string; flush?: boolean }) {
  return (
    <Text
      accessibilityRole="header"
      variant="caption"
      tone="muted"
      className={cn('font-bold uppercase tracking-wide', flush ? 'mx-0.5' : 'mx-0.5 mt-2')}
    >
      {children}
    </Text>
  );
}

/** Canvas `.sec`: an eyebrow with a link on the right. */
export function Section({
  title,
  link,
  onLink,
}: {
  title: string;
  link?: string;
  onLink?: () => void;
}) {
  return (
    <View className="mt-1.5 flex-row items-center justify-between">
      <Eyebrow flush>{title}</Eyebrow>
      {link && onLink ? (
        <Pressable
          accessibilityRole="link"
          onPress={onLink}
          className="-my-3 min-h-12 justify-center"
        >
          <Text variant="small" tone="accent" className="font-semibold">
            {link}
          </Text>
        </Pressable>
      ) : null}
    </View>
  );
}

export type Tile = 'y' | 'b' | 'p' | 'g' | 'r' | 'a' | 'n';

const TILE_BG: Record<Tile, string> = {
  y: 'bg-accent-soft',
  b: 'bg-accent2-soft',
  p: 'bg-accent3-soft',
  g: 'bg-success-soft',
  r: 'bg-error-soft',
  a: 'bg-warning-soft',
  n: 'bg-subtle',
};
const TILE_INK: Record<Tile, IconTone> = {
  y: 'accent',
  b: 'accent2',
  p: 'accent3',
  g: 'success',
  r: 'error',
  a: 'warning',
  n: 'secondary',
};

/** Canvas `.ico`: a 40 px rounded tile with an icon. */
export function IconTile({ icon, tone }: { icon: LucideIcon; tone: Tile }) {
  return (
    <View
      aria-hidden
      className={cn('h-10 w-10 items-center justify-center rounded-lg', TILE_BG[tone])}
    >
      <Icon icon={icon} size={20} tone={TILE_INK[tone]} />
    </View>
  );
}

/** Canvas `.avatar` (yellow, initials); `soft` for the pale one. */
export function InitialsAvatar({
  name,
  size = 'md',
  soft = false,
}: {
  name: string;
  size?: 'sm' | 'md' | 'lg';
  soft?: boolean;
}) {
  const box = size === 'lg' ? 'h-18 w-18' : size === 'sm' ? 'h-8 w-8' : 'h-10 w-10';
  return (
    <View
      aria-hidden
      className={cn(
        'items-center justify-center rounded-full',
        box,
        soft ? 'bg-accent-soft' : 'bg-accent',
      )}
    >
      <Text
        className={cn(
          'font-bold',
          soft ? 'text-primary' : 'text-on-accent',
          size === 'lg' ? 'text-hero' : size === 'sm' ? 'text-small' : 'text-body',
        )}
      >
        {initials(name)}
      </Text>
    </View>
  );
}

/** Canvas `.card` (hairline, 18 radius, 16 padding, gap 10); `flat` holds rows. */
export function Panel({
  children,
  tone = 'plain',
  flat = false,
  dashed = false,
  className,
  onPress,
  label,
}: {
  children: ReactNode;
  tone?: 'plain' | 'yellow' | 'soft';
  flat?: boolean;
  dashed?: boolean;
  className?: string;
  onPress?: () => void;
  /** Read by screen readers when the panel is pressable. */
  label?: string;
}) {
  const box = cn(
    'rounded-card border',
    tone === 'yellow'
      ? 'border-accent bg-accent'
      : tone === 'soft'
        ? 'border-transparent bg-accent-soft'
        : 'border-default bg-surface',
    dashed && 'border-dashed border-strong',
    flat ? 'overflow-hidden' : 'gap-3 p-4',
    className,
  );
  if (onPress) {
    return (
      <Pressable
        accessibilityRole="button"
        accessibilityLabel={label}
        onPress={onPress}
        className={cn(box, tone === 'plain' && 'hover:bg-subtle active:bg-subtle')}
      >
        {children}
      </Pressable>
    );
  }
  return <View className={box}>{children}</View>;
}

/** Canvas `.row` inside a flat card: left art, title and sub line, right. */
export const Row = memo(function Row({
  left,
  title,
  sub,
  right,
  first = false,
  onPress,
  label,
  strike = false,
}: {
  left?: ReactNode;
  title: string;
  sub?: string;
  right?: ReactNode;
  first?: boolean;
  onPress?: () => void;
  label?: string;
  /** A cancelled lecture: title struck through and muted. */
  strike?: boolean;
}) {
  const content = (
    <>
      {left}
      <View className="min-w-0 flex-1">
        <Text
          variant="bodyStrong"
          tone={strike ? 'muted' : 'primary'}
          numberOfLines={1}
          style={strike ? { textDecorationLine: 'line-through' } : undefined}
        >
          {title}
        </Text>
        {sub ? (
          <Text variant="small" tone="muted" numberOfLines={2}>
            {sub}
          </Text>
        ) : null}
      </View>
      {right}
    </>
  );
  const box = cn(
    'min-h-14 flex-row items-center gap-3 px-4 py-3',
    !first && 'border-t border-default',
  );
  if (onPress) {
    return (
      <Pressable
        accessibilityRole="button"
        accessibilityLabel={label ?? title}
        onPress={onPress}
        className={cn(box, 'hover:bg-subtle active:bg-subtle')}
      >
        {content}
      </Pressable>
    );
  }
  return <View className={box}>{content}</View>;
});

/** A stat tile of Home (`.card` / `.card.y` with a big number). */
export function StatTile({
  label,
  value,
  sub,
  yellow = false,
  onPress,
  arrow = true,
}: {
  label: string;
  value: string;
  sub: string;
  yellow?: boolean;
  onPress?: () => void;
  arrow?: boolean;
}) {
  return (
    <Panel
      tone={yellow ? 'yellow' : 'plain'}
      onPress={onPress}
      label={`${label}: ${value}, ${sub}`}
      className="min-w-0 flex-1 gap-1.5"
    >
      <View className="flex-row items-center justify-between">
        <Text className={cn('font-bold text-small', yellow ? 'text-on-accent' : 'text-primary')}>
          {label}
        </Text>
        {arrow && onPress ? <ChevronGlyph /> : null}
      </View>
      <FitText
        className={cn('font-extrabold text-stat', yellow ? 'text-on-accent' : 'text-primary')}
        maxSize={34}
        numeric
        style={{ letterSpacing: -1 }}
      >
        {value}
      </FitText>
      <Text
        className={cn('font-medium text-small', yellow ? 'text-on-accent' : 'text-muted')}
        numberOfLines={2}
      >
        {sub}
      </Text>
    </Panel>
  );
}

function ChevronGlyph() {
  return <Icon icon={ChevronRight} size={20} tone="onAccent" />;
}

/** Canvas `.seg`: two or three options in a pale track. */
export function Segmented<T extends string>({
  label,
  options,
  value,
  onChange,
}: {
  label: string;
  options: readonly { value: T; label: string }[];
  value: T;
  onChange: (value: T) => void;
}) {
  return (
    <View
      accessibilityRole="tablist"
      accessibilityLabel={label}
      className="flex-row gap-1 rounded-xl bg-subtle p-1"
    >
      {options.map((option) => {
        const on = option.value === value;
        return (
          <Pressable
            key={option.value}
            accessibilityRole="tab"
            aria-selected={on}
            onPress={() => onChange(option.value)}
            className={cn(
              'min-h-12 flex-1 items-center justify-center rounded-lg px-1.5',
              on ? 'bg-surface shadow-sm' : 'hover:bg-base',
            )}
          >
            <Text variant="small" tone={on ? 'primary' : 'muted'} className="font-semibold">
              {option.label}
            </Text>
          </Pressable>
        );
      })}
    </View>
  );
}

/** Canvas `.fchip`: a pill that is ink when picked. */
export function FilterChip({
  label,
  on,
  onPress,
}: {
  label: string;
  on: boolean;
  onPress: () => void;
}) {
  return (
    <Pressable
      accessibilityRole="radio"
      aria-checked={on}
      onPress={onPress}
      className={cn(
        'min-h-12 justify-center rounded-full border px-3.5',
        on ? 'border-ink bg-ink' : 'border-strong bg-surface hover:bg-subtle',
      )}
    >
      <Text variant="small" tone={on ? 'onInk' : 'secondary'} className="font-semibold">
        {label}
      </Text>
    </Pressable>
  );
}

/** Canvas `.bar`: a thin progress bar in ink, yellow or a subject's colour. */
export function Bar({
  value,
  label,
  tone = 'ink',
  colour,
}: {
  value: number;
  label: string;
  tone?: 'ink' | 'yellow';
  /** A subject colour (from theme/subjects), for the per-subject bars. */
  colour?: string;
}) {
  const percent = Math.round(Math.min(1, Math.max(0, value)) * 100);
  return (
    <View
      accessibilityRole="progressbar"
      accessibilityLabel={label}
      accessibilityValue={{ min: 0, max: 100, now: percent }}
      className="h-2 overflow-hidden rounded-md bg-subtle"
    >
      <View
        className={cn(
          'h-full rounded-md',
          colour ? undefined : tone === 'yellow' ? 'bg-accent' : 'bg-ink',
        )}
        style={{ width: `${percent}%`, ...(colour ? { backgroundColor: colour } : null) }}
      />
    </View>
  );
}
