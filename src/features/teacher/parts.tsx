// Building blocks of the teacher screens, drawn to the canvas boards
// (design/canvas/T-*.dc.html and W-T-*.dc.html, shared.css): the page body,
// eyebrow titles with a link, cards of rows with a heading (.ph), subject
// squares (.subj), the time column of a lecture (.lec .time) and the stat
// tiles of Today. Tokens only (ui-context.md).
import { ChevronLeft, Trash2, type LucideIcon } from 'lucide-react-native';
import { useState } from 'react';
import type { ReactNode } from 'react';
import { useTranslation } from 'react-i18next';
import { Pressable, ScrollView, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import {
  Button,
  Card,
  Icon,
  IconButton,
  ListItem,
  Text,
  type CardTone,
  type IconTileTone,
  type IconTone,
} from '@/components/ui';
import { useShellHeader } from '@/features/shell/shellHeader';
import { cn } from '@/lib/cn';
import { formatIstTime } from '@/lib/dates';
import { useBreakpoint } from '@/lib/useBreakpoint';
import { SUBJECT_INK, subjectColour, subjectKind } from '@/theme/subjects';

import { SUBJECT_GLYPH } from './subjectGlyph';

/** True on tablet and desktop widths (the canvas web boards). */
export function useWide(): boolean {
  return useBreakpoint() !== 'phone';
}

/**
 * The scrolling body of a teacher screen. Phone: canvas .scroll (8 16 28,
 * gap 12). Wide: canvas .main under the shell's top bar (32 side padding,
 * gap 18, 40 at the foot).
 */
export function TeacherPage({
  children,
  narrow = false,
}: {
  children: ReactNode;
  narrow?: boolean;
}) {
  return (
    <ScrollView className="flex-1" contentContainerClassName="pb-7 tablet:pb-10">
      <View
        className={cn(
          'w-full gap-3 self-center px-4 pt-2 tablet:gap-4.5 tablet:px-8',
          narrow ? 'max-w-reading' : 'max-w-content',
        )}
      >
        {children}
      </View>
    </ScrollView>
  );
}

/** Canvas .eyebrow (12/16 bold, upper case, muted), with a link on the right (.sec). */
export function Eyebrow({
  title,
  link,
  onLink,
}: {
  title: string;
  link?: string;
  onLink?: () => void;
}) {
  return (
    <View className="mx-0.5 mt-2.5 flex-row items-center justify-between">
      <Text accessibilityRole="header" variant="eyebrow" tone="muted">
        {title}
      </Text>
      {link && onLink ? <LinkText label={link} onPress={onLink} /> : null}
    </View>
  );
}

/** Canvas .link: 14 semibold in the dark yellow, with a 48 px touch area. */
export function LinkText({ label, onPress }: { label: string; onPress: () => void }) {
  return (
    <Pressable
      accessibilityRole="link"
      accessibilityLabel={label}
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

/**
 * Canvas `.card` holding rows with a heading (`.ph`: 16 16 8, a 17/22 title
 * and a link or control on the right).
 */
export function PanelCard({
  title,
  right,
  children,
  className,
}: {
  title?: string;
  right?: ReactNode;
  children: ReactNode;
  className?: string;
}) {
  return (
    <Card padded={false} className={className}>
      {title ? (
        <View className="flex-row items-center justify-between gap-2 px-4 pb-2 pt-4">
          <Text accessibilityRole="header" variant="heading" className="flex-1" numberOfLines={1}>
            {title}
          </Text>
          {right}
        </View>
      ) : null}
      {children}
    </Card>
  );
}

/**
 * Canvas .subj: the subject's colour with its picture in white (40, or 44
 * at the head of a card), radius 12.
 */
export function SubjectSquare({
  name,
  large = false,
  small = false,
  muted = false,
}: {
  name: string;
  large?: boolean;
  /** 36 px (canvas T-LeaveNew lecture rows). */
  small?: boolean;
  muted?: boolean;
}) {
  const Glyph = SUBJECT_GLYPH[subjectKind(name)];
  return (
    <View
      aria-hidden
      className={cn(
        'items-center justify-center rounded-lg',
        large ? 'h-11 w-11' : small ? 'h-9 w-9' : 'h-10 w-10',
        muted && 'opacity-50',
      )}
      style={{ backgroundColor: subjectColour(name) }}
    >
      <Glyph size={large ? 21 : small ? 17 : 19} color={SUBJECT_INK} strokeWidth={2} />
    </View>
  );
}

/** "4:00 pm" → ["4:00", "PM"] for the two-line time column. */
export function splitTime(iso: string): [string, string] {
  const [clock = '', half = ''] = formatIstTime(iso).split(/\s+/);
  return [clock, half.toUpperCase()];
}

/** Canvas .lec .time: the start time in bold over AM/PM in muted (52 wide). */
export function TimeColumn({ iso }: { iso: string }) {
  const [clock, half] = splitTime(iso);
  return (
    <View aria-hidden className="w-13">
      <Text variant="small" numeric className="font-bold">
        {clock}
      </Text>
      <Text variant="small" tone="muted" className="font-medium">
        {half}
      </Text>
    </View>
  );
}

/**
 * Phone stat tile of Today (canvas T-Today .grid3 .card: 12 padding, a 32
 * icon tile, the number 24 extra bold, a caption).
 */
export function MiniStat({
  icon,
  tone,
  value,
  label,
}: {
  icon: LucideIcon;
  tone: IconTileTone;
  value: string;
  label: string;
}) {
  return (
    <Card
      padded={false}
      accessible
      accessibilityLabel={`${label}: ${value}`}
      className="min-w-0 flex-1 gap-1 p-3"
    >
      <SmallTile icon={icon} tone={tone} />
      <Text variant="page" numeric className="font-extrabold">
        {value}
      </Text>
      <Text variant="caption" tone="muted" numberOfLines={2}>
        {label}
      </Text>
    </Card>
  );
}

const TILE: Record<IconTileTone, { box: string; icon: IconTone }> = {
  y: { box: 'bg-accent-soft', icon: 'accent' },
  b: { box: 'bg-accent2-soft', icon: 'accent2' },
  p: { box: 'bg-accent3-soft', icon: 'accent3' },
  g: { box: 'bg-success-soft', icon: 'success' },
  r: { box: 'bg-error-soft', icon: 'error' },
  a: { box: 'bg-warning-soft', icon: 'warning' },
  n: { box: 'bg-subtle', icon: 'secondary' },
};

/** A 32 px .ico tile with an 18 px icon (Today's stat tiles, small rows). */
export function SmallTile({ icon, tone }: { icon: LucideIcon; tone: IconTileTone }) {
  return (
    <View
      aria-hidden
      className={cn('h-8 w-8 items-center justify-center rounded-lg', TILE[tone].box)}
    >
      <Icon icon={icon} size={18} tone={TILE[tone].icon} />
    </View>
  );
}

const WIDE_TONE: Record<'b' | 'a' | 'p' | 'g' | 'y', CardTone> = {
  b: 'info',
  a: 'warning',
  p: 'tertiary',
  g: 'success',
  y: 'accentSoft',
};

const ICON_TONE = {
  b: 'accent2',
  a: 'warning',
  p: 'accent3',
  g: 'success',
  y: 'accent',
} as const;

/**
 * Web stat tile (canvas W-T-Today .g3 .card: tinted, the icon in the tint's
 * ink, the number 28/34 extra bold, a 14 label and a caption).
 */
export function WideStat({
  icon,
  tone,
  value,
  label,
  sub,
}: {
  icon: LucideIcon;
  tone: keyof typeof WIDE_TONE;
  value: string;
  label: string;
  sub?: string;
}) {
  return (
    <Card
      tone={WIDE_TONE[tone]}
      accessible
      accessibilityLabel={`${label}: ${value}${sub ? `, ${sub}` : ''}`}
      className="min-w-0 flex-1 gap-1.5"
    >
      <Icon icon={icon} size={22} tone={ICON_TONE[tone]} />
      <Text variant="display" numeric className="font-extrabold">
        {value}
      </Text>
      <Text variant="label" tone="secondary">
        {label}
      </Text>
      {sub ? (
        <Text variant="caption" tone="muted" numberOfLines={1}>
          {sub}
        </Text>
      ) : null}
    </Card>
  );
}

/** Canvas web two-column body (.md): main column and a 380 px side column. */
export function TwoColumns({ main, side }: { main: ReactNode; side: ReactNode }) {
  return (
    <View className="flex-row items-start gap-4.5">
      <View className="min-w-0 flex-1 gap-4">{main}</View>
      <View className="w-aside gap-4">{side}</View>
    </View>
  );
}

/** Greeting by the IST hour: morning before 12, afternoon before 17, else evening. */
export function greetingPart(now: Date = new Date()): 'morning' | 'afternoon' | 'evening' {
  const hour = Number(
    new Intl.DateTimeFormat('en-GB', {
      timeZone: 'Asia/Kolkata',
      hour: '2-digit',
      hourCycle: 'h23',
    }).format(now),
  );
  if (hour < 12) return 'morning';
  if (hour < 17) return 'afternoon';
  return 'evening';
}

/**
 * Canvas .top / .wtop of a page opened from a list: the shell's top bar
 * shows the page title, the line under it and a back arrow, and phones
 * drop the tab bar (as on the canvas sub pages).
 */
export function usePageHead({ title, sub }: { title: string; sub?: string }): void {
  useShellHeader({ title, subtitle: sub, back: true, hideTabs: true });
}

/**
 * A state opened in place inside a page (a form, a month, a drill-down) (.back + the page title): a
 * with its own back: a 40 px back button pulled into the edge and the
 * title, inside the body; back closes the state.
 */
export function BackRow({
  title,
  sub,
  onBack,
  right,
}: {
  title: string;
  sub?: string;
  onBack: () => void;
  right?: ReactNode;
}) {
  const { t } = useTranslation();
  return (
    <View className="flex-row items-center gap-2.5">
      <IconButton
        icon={ChevronLeft}
        size={24}
        accessibilityLabel={t('shell.back')}
        onPress={onBack}
        className="-ml-3"
      />
      <View className="min-w-0 flex-1">
        <Text accessibilityRole="header" variant="title" numberOfLines={1}>
          {title}
        </Text>
        {sub ? (
          <Text variant="small" tone="muted" className="font-medium" numberOfLines={1}>
            {sub}
          </Text>
        ) : null}
      </View>
      {right}
    </View>
  );
}

/** Canvas .sticky: the action bar at the foot (12 16 18, hairline on top). */
export function StickyBar({ children }: { children: ReactNode }) {
  const insets = useSafeAreaInsets();
  return (
    <View
      className="flex-row gap-2.5 border-t border-default bg-surface px-4 pt-3 tablet:px-8"
      style={{ paddingBottom: 18 + insets.bottom }}
    >
      {children}
    </View>
  );
}

/**
 * Count tile of a teacher list page (canvas T-Submissions / T-QuizResults
 * .grid3 .card: 12 padding, the number 22 bold, a caption; web .g4 cards
 * tinted, 16 padding, the number 24+).
 */
export function CountTile({
  value,
  label,
  tone = 'default',
}: {
  value: string;
  label: string;
  tone?: CardTone;
}) {
  return (
    <Card
      tone={tone}
      padded={false}
      accessible
      accessibilityLabel={`${label}: ${value}`}
      className="min-w-0 flex-1 gap-0.5 p-3 tablet:p-4"
    >
      <Text variant="title" numeric className="font-bold tablet:text-page">
        {value}
      </Text>
      <Text variant="caption" tone="muted" numberOfLines={1}>
        {label}
      </Text>
    </Card>
  );
}

/**
 * The red Delete row of an Actions card (canvas .row with .ico r) that asks
 * first in place (the canvas "Delete …?" sheet: the question, Keep and a
 * filled red Delete).
 */
export function DeleteRow({
  title,
  sub,
  question,
  keepLabel,
  deleteLabel,
  deleting,
  onDelete,
  divider = true,
}: {
  title: string;
  sub: string;
  /** The hairline above the row (off when it is the card's first row). */
  divider?: boolean;
  question: string;
  keepLabel: string;
  deleteLabel: string;
  deleting: boolean;
  onDelete: () => void;
}) {
  const [asking, setAsking] = useState(false);
  return (
    <>
      <ListItem
        divider={divider}
        icon={Trash2}
        iconTone="r"
        title={title}
        subtitle={sub}
        onPress={() => setAsking(true)}
      />
      {asking ? (
        <View accessibilityRole="alert" className="gap-2.5 border-t border-default px-4 py-3">
          <Text variant="heading">{question}</Text>
          <View className="flex-row gap-2.5">
            <Button
              label={keepLabel}
              variant="outline"
              className="flex-1"
              onPress={() => setAsking(false)}
            />
            <Button
              label={deleteLabel}
              variant="destructive"
              className="flex-1"
              loading={deleting}
              onPress={onDelete}
            />
          </View>
        </View>
      ) : null}
    </>
  );
}

/**
 * Canvas .fab: the yellow 56 px button at the foot on the right (16 from
 * the side), radius 18, bold label with its icon, a soft shadow.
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
      className="absolute bottom-4 right-4 h-14 flex-row items-center gap-2 rounded-card bg-accent px-5 shadow-md hover:bg-accent-strong active:bg-accent-strong"
    >
      <Icon icon={icon} size={20} tone="onAccent" />
      <Text tone="onAccent" className="font-bold">
        {label}
      </Text>
    </Pressable>
  );
}
