// Building blocks of the public website (canvas W-Site-*, its own <style>):
// .wrap, .band, .kicker, .big, .h2s, .lead, .fcard, .cols, .tick, details.
import type { LucideIcon } from 'lucide-react-native';
import { Check, ChevronDown } from 'lucide-react-native';
import { useState, type ReactNode } from 'react';
import { Pressable, View } from 'react-native';

import { Icon, Text, type IconTone } from '@/components/ui';
import { cn } from '@/lib/cn';
import { useBreakpoint } from '@/lib/useBreakpoint';

/** Canvas .wrap: 1180 wide at most, 24 side padding, centred. */
export function Wrap({ children, className }: { children: ReactNode; className?: string }) {
  return <View className={cn('mx-auto w-full max-w-site px-6', className)}>{children}</View>;
}

/** Canvas .band: a full-width section, 72 above and below (48 on phones). */
export function Band({
  children,
  tone = 'base',
}: {
  children: ReactNode;
  tone?: 'base' | 'alt' | 'ink';
}) {
  const phone = useBreakpoint() === 'phone';
  return (
    <View
      className={cn(
        phone ? 'py-12' : 'py-[72px]',
        tone === 'alt' && 'bg-subtle',
        tone === 'ink' && 'bg-inverse',
      )}
    >
      {children}
    </View>
  );
}

/** Canvas .kicker: small yellow-brown capitals above a heading. */
export function Kicker({ children }: { children: string }) {
  return (
    <Text tone="accent" className="font-bold text-[13px] uppercase leading-[18px] tracking-kicker">
      {children}
    </Text>
  );
}

/** Canvas .big: the page's main heading. */
export function PageTitle({ children, center }: { children: string; center?: boolean }) {
  const phone = useBreakpoint() === 'phone';
  return (
    <Text
      accessibilityRole="header"
      aria-level={1}
      className={cn(
        'font-extrabold tracking-hero',
        phone ? 'text-site-hero-sm' : 'text-site-hero',
        center && 'text-center',
      )}
    >
      {children}
    </Text>
  );
}

/** Canvas .h2s: a section heading. */
export function SectionTitle({
  children,
  center,
  inverse,
}: {
  children: string;
  center?: boolean;
  inverse?: boolean;
}) {
  const phone = useBreakpoint() === 'phone';
  return (
    <Text
      accessibilityRole="header"
      aria-level={2}
      tone={inverse ? 'onInverse' : 'primary'}
      className={cn(
        'font-extrabold tracking-h2',
        phone ? 'text-site-h2-sm' : 'text-site-h2',
        center && 'text-center',
      )}
    >
      {children}
    </Text>
  );
}

/** Canvas .lead: the larger paragraph under a heading. */
export function Lead({
  children,
  center,
  inverse,
}: {
  children: string;
  center?: boolean;
  inverse?: boolean;
}) {
  return (
    <Text
      tone={inverse ? 'onInverseMuted' : 'secondary'}
      className={cn('font-sans text-site-lead', center && 'text-center')}
    >
      {children}
    </Text>
  );
}

/** Canvas .fcard: white card, radius 20, 22 padding. */
export function SiteCard({
  children,
  className,
  emphasis,
  padded = 'normal',
}: {
  children: ReactNode;
  className?: string;
  /** "Most popular" plan: 2 px ink border. */
  emphasis?: boolean;
  padded?: 'normal' | 'large' | 'none';
}) {
  return (
    <View
      className={cn(
        'gap-2.5 rounded-3xl bg-surface',
        emphasis ? 'border-2 border-ink' : 'border border-default',
        padded === 'normal' && 'p-[22px]',
        padded === 'large' && 'p-[28px]',
        padded === 'none' && 'overflow-hidden',
        className,
      )}
    >
      {children}
    </View>
  );
}

/**
 * Canvas .cols / .cols2: repeat(auto-fit, minmax(N, 1fr)) as wrapping
 * columns that grow to fill the row.
 */
export function Columns({
  children,
  min = 250,
  gap = 18,
  align = 'stretch',
}: {
  children: ReactNode;
  min?: number;
  gap?: number;
  align?: 'stretch' | 'start' | 'center';
}) {
  return (
    <View
      style={{
        flexDirection: 'row',
        flexWrap: 'wrap',
        gap,
        alignItems: align === 'start' ? 'flex-start' : align === 'center' ? 'center' : 'stretch',
      }}
    >
      {children}
    </View>
  );
}

/** One column inside `Columns`. */
export function Column({ children, min = 250 }: { children: ReactNode; min?: number }) {
  return (
    <View style={{ flexGrow: 1, flexShrink: 1, flexBasis: min, minWidth: 0 }}>{children}</View>
  );
}

const tileClass = {
  y: 'bg-accent-soft',
  b: 'bg-accent2-soft',
  p: 'bg-accent3-soft',
  g: 'bg-success-soft',
  n: 'bg-subtle',
} as const;

const tileTone: Record<keyof typeof tileClass, IconTone> = {
  y: 'accent',
  b: 'accent2',
  p: 'accent3',
  g: 'success',
  n: 'secondary',
};

/** Canvas .ico: a 40 px tinted tile with an icon. */
export function IconTile({
  icon,
  tone = 'y',
}: {
  icon: LucideIcon;
  tone?: keyof typeof tileClass;
}) {
  return (
    <View className={cn('h-10 w-10 items-center justify-center rounded-lg', tileClass[tone])}>
      <Icon icon={icon} size={20} tone={tileTone[tone]} />
    </View>
  );
}

/** Canvas .tick: a green check and a line of text. */
export function Tick({ children, inverse }: { children: string; inverse?: boolean }) {
  return (
    <View className="gap-2.5 flex-row items-start">
      <View className="mt-[3px]">
        <Icon icon={Check} size={16} tone={inverse ? 'onInverse' : 'success'} />
      </View>
      <Text tone={inverse ? 'onInverse' : 'primary'} className="flex-1 text-site-body">
        {children}
      </Text>
    </View>
  );
}

/** Canvas <details class="fcard">: a question that opens to its answer. */
export function FaqItem({ question, answer }: { question: string; answer: string }) {
  const [open, setOpen] = useState(false);
  return (
    <SiteCard className="gap-1.5">
      <Pressable
        accessibilityRole="button"
        aria-expanded={open}
        onPress={() => setOpen((v) => !v)}
        className="min-h-12 flex-row items-center justify-between gap-3"
      >
        <Text className="flex-1 font-bold text-site-body">{question}</Text>
        <View style={{ transform: [{ rotate: open ? '180deg' : '0deg' }] }}>
          <Icon icon={ChevronDown} size={20} tone="muted" />
        </View>
      </Pressable>
      {open ? (
        <Text tone="secondary" className="text-site-body">
          {answer}
        </Text>
      ) : null}
    </SiteCard>
  );
}

/** A feature card: tile (optional), bold title, small text. */
export function FeatureCard({
  icon,
  tone = 'b',
  title,
  text,
  large,
}: {
  icon?: LucideIcon;
  tone?: keyof typeof tileClass;
  title: string;
  text: string;
  /** Landing "Who it is for" cards: 20 px title, body text. */
  large?: boolean;
}) {
  return (
    <SiteCard className={large ? 'gap-2.5 h-full' : 'h-full gap-1.5'}>
      {icon ? <IconTile icon={icon} tone={tone} /> : null}
      <Text className={cn('font-bold', large ? 'text-[20px] leading-[26px]' : 'text-site-body')}>
        {title}
      </Text>
      <Text
        tone={large ? 'secondary' : 'muted'}
        className={large ? 'text-site-body' : 'text-[14px] leading-[20px]'}
      >
        {text}
      </Text>
    </SiteCard>
  );
}
