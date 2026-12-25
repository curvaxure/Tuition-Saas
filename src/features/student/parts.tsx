// Building blocks of the student screens, drawn to the canvas boards
// (design/canvas/S-*.dc.html and W-S-*.dc.html, shared.css): the page body,
// eyebrow titles, card headers, subject tiles, stat tiles and the lecture
// time column. Tokens only (ui-context.md); kit components do the rest.
import { createElement, type ReactNode } from 'react';
import { Pressable, ScrollView, View } from 'react-native';

import { subjectIcon } from '@/components/SubjectArt';
import { Text } from '@/components/ui';
import { cn } from '@/lib/cn';
import { formatIstTime } from '@/lib/dates';
import { SUBJECT_INK, subjectColour } from '@/theme/subjects';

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
      <Text
        tone={yellow ? 'onAccent' : 'primary'}
        className="font-extrabold text-stat tracking-hero"
        numberOfLines={1}
        adjustsFontSizeToFit
        numeric
      >
        {value}
        {unit ? (
          <Text tone="muted" className="font-extrabold text-card-title">
            {unit}
          </Text>
        ) : null}
      </Text>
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
