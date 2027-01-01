// Building blocks of the student screens, drawn to the canvas boards
// (design/canvas/S-*.dc.html and W-S-*.dc.html, shared.css): the page body,
// eyebrow titles, card headers, subject tiles, stat tiles and the lecture
// time column. Tokens only (ui-context.md); kit components do the rest.
import { router } from 'expo-router';
import { ChevronLeft, type LucideIcon } from 'lucide-react-native';
import { createElement, type ReactNode } from 'react';
import { useTranslation } from 'react-i18next';
import { Pressable, ScrollView, View } from 'react-native';
import Svg, { Circle } from 'react-native-svg';

import { subjectIcon } from '@/components/SubjectArt';
import { FitText, Icon, IconButton, Text } from '@/components/ui';
import { useHasShellHeader, useShellHeader } from '@/features/shell/shellHeader';
import { cn } from '@/lib/cn';
import { formatIstTime } from '@/lib/dates';
import { SUBJECT_INK, subjectColour } from '@/theme/subjects';
import { useTheme } from '@/theme/ThemeProvider';

/**
 * The scrolling page (canvas `.scroll`: 8 / 16 / 28 padding, 12 gap; web
 * `.main`: 32 sides, 18 gap). `reading` keeps one column at 720 px.
 */
export function StudentBody({
  children,
  reading = false,
}: {
  children: ReactNode;
  reading?: boolean;
}) {
  return (
    <ScrollView className="flex-1" contentContainerClassName="pb-7 tablet:pb-10">
      <View
        className={cn(
          'w-full gap-3 self-center px-4 pt-2 tablet:gap-4.5 tablet:px-8 tablet:pt-4',
          reading ? 'max-w-reading' : 'max-w-content',
        )}
      >
        {children}
      </View>
    </ScrollView>
  );
}

/**
 * A sub-page's head (canvas `.top` with `.back`): the back arrow, the page
 * title (20/26 bold) and a muted line under it. Back goes to `fallback`
 * when there is no history (a link opened straight). Without `fallback`
 * (a page of the side nav) there is no back arrow.
 */
export function PageHeader({
  title,
  sub,
  fallback,
}: {
  title: string;
  sub?: string;
  fallback?: string;
}) {
  const { t } = useTranslation();
  // Inside the role shell the top bar is the page head (canvas: one header
  // per board, sub pages without the tab bar); elsewhere it is drawn here.
  const hosted = useHasShellHeader();
  useShellHeader(
    hosted
      ? { title, subtitle: sub, ...(fallback ? { back: fallback, hideTabs: true } : {}) }
      : null,
  );
  if (hosted) return null;
  return (
    <View className="-mt-1 flex-row items-center gap-2.5">
      {fallback ? (
        <IconButton
          icon={ChevronLeft}
          size={22}
          accessibilityLabel={t('shell.back')}
          onPress={() => (router.canGoBack() ? router.back() : router.replace(fallback as never))}
          className="-ml-3"
        />
      ) : null}
      <View className="min-w-0 flex-1">
        <Text accessibilityRole="header" variant="title" numberOfLines={2}>
          {title}
        </Text>
        {sub ? (
          <Text variant="small" tone="muted" className="font-medium" numberOfLines={1}>
            {sub}
          </Text>
        ) : null}
      </View>
    </View>
  );
}

/** Canvas `.eyebrow`: 12/16 bold upper case, 10 above (none when `flush`). */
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

/** Canvas `.link`: 14/18 semibold in the yellow text colour, 48 high to press. */
export function TextLink({ label, onPress }: { label: string; onPress: () => void }) {
  return (
    <Pressable
      accessibilityRole="link"
      onPress={onPress}
      hitSlop={8}
      className="-my-3 min-h-12 justify-center"
    >
      <Text variant="label" tone="accent">
        {label}
      </Text>
    </Pressable>
  );
}

/** Canvas `.sec`: an eyebrow with a link or a caption on the right. */
export function SectionHead({
  title,
  link,
  onLink,
  aside,
}: {
  title: string;
  link?: string;
  onLink?: () => void;
  aside?: ReactNode;
}) {
  return (
    <View className="mt-1.5 flex-row items-center justify-between gap-2">
      <Eyebrow flush>{title}</Eyebrow>
      {link && onLink ? <TextLink label={link} onPress={onLink} /> : aside}
    </View>
  );
}

/** Web card header (`.ph`: 16 / 16 / 8 padding): an `.h2` title and a link. */
export function CardHead({
  title,
  link,
  onLink,
}: {
  title: string;
  link?: string;
  onLink?: () => void;
}) {
  return (
    <View className="flex-row items-center justify-between gap-2 px-4 pb-2 pt-4">
      <Text accessibilityRole="header" variant="heading" className="flex-1" numberOfLines={1}>
        {title}
      </Text>
      {link && onLink ? <TextLink label={link} onPress={onLink} /> : null}
    </View>
  );
}

const TILE = {
  28: { box: 'h-7 w-7', icon: 16 },
  36: { box: 'h-9 w-9', icon: 18 },
  40: { box: 'h-10 w-10', icon: 20 },
  44: { box: 'h-11 w-11', icon: 20 },
} as const;

/** Canvas `.subj`: the subject's colour square (radius 12) with its picture. */
export function SubjectTile({
  name,
  size = 40,
  muted = false,
}: {
  name: string;
  size?: keyof typeof TILE;
  muted?: boolean;
}) {
  const tile = TILE[size];
  return (
    <View
      aria-hidden
      className={cn('items-center justify-center rounded-lg', tile.box, muted && 'opacity-50')}
      style={{ backgroundColor: subjectColour(name) }}
    >
      {createElement(subjectIcon(name), {
        size: tile.icon,
        color: SUBJECT_INK,
        strokeWidth: 2,
      })}
    </View>
  );
}

/** "4:00 pm" → ["4:00", "PM"] for the canvas time column. */
export function timeParts(at: string): [string, string] {
  const [clock = '', suffix = ''] = formatIstTime(at).split(' ');
  return [clock, suffix.toUpperCase()];
}

/**
 * Canvas `.lec .time`: 54 wide. Home: the clock in bold with AM / PM under
 * it; the week view: the start ("4:00 PM") with the end clock under it.
 */
export function TimeColumn({ at, end }: { at: string; end?: string }) {
  const [clock, suffix] = timeParts(at);
  return (
    <View aria-hidden className="w-14 pt-0.5">
      <Text variant="small" numeric className="font-bold">
        {end ? `${clock} ${suffix}` : clock}
      </Text>
      <Text variant="small" tone="muted" numeric className="font-medium">
        {end ? timeParts(end)[0] : suffix}
      </Text>
    </View>
  );
}

/**
 * A stat tile of Home (canvas `.card` / `.card.y`): a 13 px bold label with
 * an icon, the 34 px extra-bold number and a line under it.
 */
export function StatTile({
  label,
  value,
  unit,
  sub,
  icon,
  yellow = false,
  onPress,
}: {
  label: string;
  value: string;
  /** A smaller muted part after the number ("/50"). */
  unit?: string;
  sub: string;
  icon?: ReactNode;
  yellow?: boolean;
  onPress?: () => void;
}) {
  return (
    <Pressable
      accessibilityRole={onPress ? 'button' : undefined}
      accessibilityLabel={`${label}: ${value}${unit ?? ''}, ${sub}`}
      disabled={!onPress}
      onPress={onPress}
      className={cn(
        'min-w-0 flex-1 gap-1.5 rounded-card border p-4',
        yellow
          ? 'border-accent bg-accent hover:bg-accent-strong active:bg-accent-strong'
          : 'border-default bg-surface hover:bg-subtle active:bg-subtle',
      )}
    >
      <View className="flex-row items-center justify-between gap-2">
        <Text
          variant="small"
          tone={yellow ? 'onAccent' : 'primary'}
          className="flex-1 font-bold"
          numberOfLines={1}
        >
          {label}
        </Text>
        {icon}
      </View>
      <FitText
        tone={yellow ? 'onAccent' : 'primary'}
        className="font-extrabold text-stat tracking-hero"
        maxSize={34}
        measure={`${value}${unit ?? ''}`}
        numeric
      >
        {value}
        {unit ? (
          <Text tone="muted" className="font-extrabold text-card-title">
            {unit}
          </Text>
        ) : null}
      </FitText>
      <Text
        variant="small"
        tone={yellow ? 'onAccent' : 'muted'}
        className="font-medium"
        numberOfLines={1}
      >
        {sub}
      </Text>
    </Pressable>
  );
}

/** Canvas `.sticky`: the action bar under a page (12 / 16 / 18, hairline above). */
export function StickyBar({ children }: { children: ReactNode }) {
  return (
    <View className="w-full flex-row gap-2.5 border-t border-default bg-surface px-4 pb-4.5 pt-3">
      <View className="w-full max-w-reading flex-row gap-2.5 self-center">{children}</View>
    </View>
  );
}

/**
 * Canvas `.banner`: a block in the subject's colour (radius 20, 18 padding)
 * with its picture, a 20/26 bold title and a 13 px line, text at the foot.
 */
export function SubjectHero({ name, title, sub }: { name: string; title: string; sub?: string }) {
  return (
    <View
      className="min-h-24 justify-end gap-1 rounded-3xl p-4.5"
      style={{ backgroundColor: subjectColour(name) }}
    >
      <View aria-hidden className="mb-1">
        {createElement(subjectIcon(name), { size: 24, color: SUBJECT_INK, strokeWidth: 2 })}
      </View>
      <Text
        accessibilityRole="header"
        className="font-bold text-title"
        style={{ color: SUBJECT_INK }}
      >
        {title}
      </Text>
      {sub ? (
        <Text variant="small" style={{ color: SUBJECT_INK }}>
          {sub}
        </Text>
      ) : null}
    </View>
  );
}

const RING = 76;
const STROKE = 9;

/** Canvas `.ring` (76 px, stroke 9) on the yellow card: an ink arc on a pale track. */
export function Ring({ percent }: { percent: number }) {
  const { colors } = useTheme();
  const r = (RING - STROKE) / 2;
  const length = 2 * Math.PI * r;
  return (
    <View aria-hidden>
      <Svg width={RING} height={RING}>
        <Circle
          cx={RING / 2}
          cy={RING / 2}
          r={r}
          stroke={colors['--bg-surface']}
          strokeWidth={STROKE}
          fill="none"
          opacity={0.6}
        />
        <Circle
          cx={RING / 2}
          cy={RING / 2}
          r={r}
          stroke={colors['--text-primary']}
          strokeWidth={STROKE}
          strokeLinecap="round"
          fill="none"
          strokeDasharray={`${(length * Math.min(100, Math.max(0, percent))) / 100} ${length}`}
          transform={`rotate(-90 ${RING / 2} ${RING / 2})`}
        />
      </Svg>
    </View>
  );
}

/** Canvas `.bar` filled in the subject's colour (attendance by subject). */
export function SubjectBar({ name, percent }: { name: string; percent: number }) {
  return (
    <View aria-hidden className="h-2 overflow-hidden rounded-full bg-subtle">
      <View
        className="h-full rounded-full"
        style={{
          width: `${Math.min(100, Math.max(0, percent))}%`,
          backgroundColor: subjectColour(name),
        }}
      />
    </View>
  );
}

/**
 * Canvas `.fab`: the yellow 56 high action at the bottom right of a page
 * (radius 18, 20 sides, 16 px bold label with an icon). Put it after the
 * page body inside a `flex-1` view.
 */
export function Fab({
  label,
  icon,
  onPress,
}: {
  label: string;
  icon: LucideIcon;
  onPress: () => void;
}) {
  return (
    <Pressable
      accessibilityRole="button"
      accessibilityLabel={label}
      onPress={onPress}
      className="absolute bottom-4 right-4 h-14 flex-row items-center gap-2 rounded-card bg-accent px-5 hover:bg-accent-strong active:bg-accent-strong tablet:bottom-8 tablet:right-8"
    >
      <Icon icon={icon} size={22} tone="onAccent" />
      <Text tone="onAccent" className="font-bold text-lead">
        {label}
      </Text>
    </Pressable>
  );
}

/** Canvas `.tbl th`: 12 px bold upper case, muted, 10 / 14 padding. `wide` cells share the rest. */
export function TableHead({
  label,
  right = false,
  wide = false,
}: {
  label: string;
  right?: boolean;
  wide?: boolean;
}) {
  return (
    <View className={cn('px-3.5 py-2.5', wide ? 'min-w-36 flex-1' : 'w-24', right && 'items-end')}>
      <Text
        tone="muted"
        className="font-bold text-caption uppercase tracking-eyebrow"
        numberOfLines={1}
      >
        {label}
      </Text>
    </View>
  );
}

/** Canvas `.tbl td`: 12 / 14 padding; same widths as TableHead. */
export function TableCell({
  children,
  right = false,
  wide = false,
}: {
  children: ReactNode;
  right?: boolean;
  wide?: boolean;
}) {
  return (
    <View
      className={cn(
        'justify-center px-3.5 py-3',
        wide ? 'min-w-36 flex-1' : 'w-24',
        right && 'items-end',
      )}
    >
      {children}
    </View>
  );
}

/** Canvas `.tbl`: a head row and hairline rows; scrolls sideways when narrow. */
export function SimpleTable({ head, rows }: { head: ReactNode; rows: ReactNode[] }) {
  return (
    <ScrollView
      horizontal
      showsHorizontalScrollIndicator={false}
      contentContainerClassName="min-w-full flex-col"
    >
      <View className="flex-row border-b border-default">{head}</View>
      {rows.map((row, index) => (
        // The caller's order is the key; rows carry their own keys inside.
        <View
          key={index}
          className={cn('flex-row', index < rows.length - 1 && 'border-b border-default')}
        >
          {row}
        </View>
      ))}
    </ScrollView>
  );
}
