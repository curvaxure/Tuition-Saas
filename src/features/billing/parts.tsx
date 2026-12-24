// Small pieces shared by the billing screens and the console (canvas
// boards Billing, W-Billing, W-P-Institute): usage bars, plan state label,
// prices with the "[YOUR PRICE]" placeholder.
import { CircleAlert, Clock, Pause, Check, type LucideIcon } from 'lucide-react-native';
import type { ReactNode } from 'react';
import { useTranslation } from 'react-i18next';
import { Pressable, View } from 'react-native';

import { Icon, Text, type IconTone } from '@/components/ui';
import { cn } from '@/lib/cn';
import { formatDate, istDate } from '@/lib/dates';
import { formatRupees } from '@/lib/money';
import type { CentreState } from '@/services/billingApi';

/** "₹1,999", or the canvas placeholder while the owner has set no price. */
export function priceText(paise: number | null | undefined, placeholder: string): string {
  return paise === null || paise === undefined ? placeholder : formatRupees(paise);
}

/** "9 Dec 2026" for a moment (timestamptz) in India. */
export function formatMomentDate(value: string): string {
  return formatDate(istDate(value));
}

/** Days from now until a moment, rounded up (0 = today or past). */
export function daysUntil(value: string, now: Date = new Date()): number {
  return Math.max(0, Math.ceil((new Date(value).getTime() - now.getTime()) / 86_400_000));
}

export function gigabytes(bytes: number): string {
  const gb = bytes / 1024 ** 3;
  return gb >= 100 ? gb.toFixed(0) : gb.toFixed(1);
}

/** One usage line: name, "142 of 300", and an ink bar (canvas .bar). */
export function UsageBar({
  label,
  used,
  limit,
  text,
}: {
  label: string;
  used: number;
  limit: number | null;
  /** What the right side says. */
  text: string;
}) {
  const share = limit ? Math.min(1, used / limit) : 0;
  const full = limit !== null && used >= limit;
  return (
    <View className="gap-1.5">
      <View className="flex-row items-center justify-between gap-2">
        <Text className="font-bold text-[14px] leading-[20px]">{label}</Text>
        <Text variant="small" tone="muted" numeric>
          {text}
        </Text>
      </View>
      <View
        accessibilityRole="progressbar"
        accessibilityLabel={`${label}: ${text}`}
        accessibilityValue={{ min: 0, max: 100, now: Math.round(share * 100) }}
        className="h-2 overflow-hidden rounded-[4px] bg-subtle"
      >
        <View
          className={cn('h-full rounded-[4px]', full ? 'bg-warning' : 'bg-ink')}
          style={{ width: `${Math.round(share * 100)}%` }}
        />
      </View>
    </View>
  );
}

export interface Usage {
  students: number;
  branches: number;
  staff: number;
  storage_bytes: number;
}

export interface Limits {
  students: number | null;
  branches: number | null;
  staff: number | null;
  storage_gb: number | null;
}

/** Students, branches, staff logins and storage against the plan. */
export function UsageBars({
  usage,
  limits,
  columns,
}: {
  usage: Usage;
  limits: Limits;
  columns: 1 | 2;
}) {
  const { t } = useTranslation();
  const count = (used: number, limit: number | null) =>
    limit === null
      ? t('billing.ofUnlimited', { used: used.toLocaleString('en-IN') })
      : t('billing.ofLimit', {
          used: used.toLocaleString('en-IN'),
          limit: limit.toLocaleString('en-IN'),
        });
  const storageUsed = gigabytes(usage.storage_bytes);
  const items = [
    {
      key: 'students',
      label: t('billing.students'),
      used: usage.students,
      limit: limits.students,
      text: count(usage.students, limits.students),
    },
    {
      key: 'branches',
      label: t('billing.branches'),
      used: usage.branches,
      limit: limits.branches,
      text: count(usage.branches, limits.branches),
    },
    {
      key: 'staff',
      label: t('billing.staffLogins'),
      used: usage.staff,
      limit: limits.staff,
      text: count(usage.staff, limits.staff),
    },
    {
      key: 'storage',
      label: t('billing.storage'),
      used: usage.storage_bytes / 1024 ** 3,
      limit: limits.storage_gb,
      text:
        limits.storage_gb === null
          ? t('billing.storageUnlimited', { used: storageUsed })
          : t('billing.storageOf', { used: storageUsed, limit: limits.storage_gb }),
    },
  ];
  return (
    <View className={cn(columns === 2 ? 'flex-row flex-wrap gap-x-6 gap-y-3.5' : 'gap-3')}>
      {items.map((item) => (
        <View key={item.key} className={columns === 2 ? 'min-w-48 flex-1 basis-[45%]' : undefined}>
          <UsageBar label={item.label} used={item.used} limit={item.limit} text={item.text} />
        </View>
      ))}
    </View>
  );
}

const STATE_STYLE: Record<CentreState, { icon: LucideIcon; tone: IconTone }> = {
  active: { icon: Check, tone: 'success' },
  trial: { icon: Clock, tone: 'info' },
  past_due: { icon: CircleAlert, tone: 'error' },
  cancelled: { icon: Clock, tone: 'warning' },
  paused: { icon: Pause, tone: 'warning' },
  closed: { icon: Pause, tone: 'muted' },
};

/** Canvas .st: icon and coloured word (Active, On trial, Payment failed…). */
export function PlanStateLabel({ state, label }: { state: CentreState; label: string }) {
  const style = STATE_STYLE[state];
  return (
    <View accessible accessibilityLabel={label} className="flex-row items-center gap-1.5">
      <Icon icon={style.icon} size={16} tone={style.tone} />
      <Text
        tone={style.tone}
        className="font-semibold text-[14px] leading-[18px]"
        numberOfLines={1}
      >
        {label}
      </Text>
    </View>
  );
}

/** Canvas .ico: a 40 px rounded tile with an icon. */
export function IconTile({
  icon,
  tone = 'neutral',
  size = 40,
}: {
  icon: LucideIcon;
  tone?: 'neutral' | 'yellow' | 'red' | 'amber' | 'blue' | 'green' | 'white';
  size?: 40 | 72;
}) {
  const box: Record<string, string> = {
    neutral: 'bg-subtle',
    yellow: 'bg-accent-soft',
    red: 'bg-error-soft',
    amber: 'bg-warning-soft',
    blue: 'bg-info-soft',
    green: 'bg-success-soft',
    white: 'bg-surface',
  };
  const iconTone: Record<string, IconTone> = {
    neutral: 'secondary',
    yellow: 'accent',
    red: 'error',
    amber: 'warning',
    blue: 'info',
    green: 'success',
    white: 'accent',
  };
  return (
    <View
      aria-hidden
      className={cn(
        'items-center justify-center',
        size === 72 ? 'h-[72px] w-[72px] rounded-3xl' : 'h-10 w-10 rounded-lg',
        box[tone],
      )}
    >
      <Icon icon={icon} size={size === 72 ? 24 : 20} tone={iconTone[tone]} />
    </View>
  );
}

/** Canvas .row inside a flat card: tile, title and subtitle, right side. */
export function Row({
  icon,
  iconTone,
  title,
  subtitle,
  right,
  first = false,
  mono = false,
  onPress,
  accessibilityLabel,
}: {
  icon?: LucideIcon;
  iconTone?: 'neutral' | 'yellow' | 'red' | 'amber' | 'blue' | 'green';
  title: string;
  subtitle?: string;
  right?: ReactNode;
  first?: boolean;
  mono?: boolean;
  onPress?: () => void;
  accessibilityLabel?: string;
}) {
  const content = (
    <>
      {icon ? <IconTile icon={icon} tone={iconTone} /> : null}
      <View className="min-w-0 flex-1">
        <Text numberOfLines={1} mono={mono} className={cn('font-semibold', mono && 'text-[14px]')}>
          {title}
        </Text>
        {subtitle ? (
          <Text variant="small" tone="muted" numberOfLines={2}>
            {subtitle}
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
  if (!onPress) return <View className={box}>{content}</View>;
  return (
    <Pressable
      accessibilityRole="button"
      accessibilityLabel={accessibilityLabel ?? title}
      onPress={onPress}
      className={cn(box, 'hover:bg-subtle active:bg-subtle')}
    >
      {content}
    </Pressable>
  );
}

/** Canvas .eyebrow: small caps section label. */
export function Eyebrow({ children }: { children: string }) {
  return (
    <Text
      accessibilityRole="header"
      tone="muted"
      className="mt-2.5 mx-0.5 font-bold text-[12px] uppercase leading-[16px] tracking-[0.6px]"
    >
      {children}
    </Text>
  );
}

const TILE_TONES = {
  plain: 'border-default bg-surface',
  yellow: 'border-accent bg-accent',
  soft: 'border-accent-soft bg-accent-soft',
  danger: 'border-error-soft bg-error-soft',
  subtle: 'border-subtle bg-subtle',
} as const;

const TILE_GAPS = {
  0: 'gap-0',
  0.5: 'gap-0.5',
  1: 'gap-1',
  1.5: 'gap-1.5',
  2: 'gap-2',
  2.5: 'gap-2.5',
  3: 'gap-3',
  3.5: 'gap-3.5',
  4: 'gap-4',
  5: 'gap-5',
} as const;

/** Canvas .card in its tints (.card.y, .card.ys): 18 radius, 16 padding. */
export function Tile({
  tone = 'plain',
  gap = 2.5,
  className,
  children,
}: {
  tone?: keyof typeof TILE_TONES;
  /** Space between children (canvas cards set their own gap). */
  gap?: keyof typeof TILE_GAPS;
  /** Layout extras only (padding, direction); never colour, radius or gap. */
  className?: string;
  children: ReactNode;
}) {
  return (
    <View
      className={cn('rounded-card border', TILE_TONES[tone], TILE_GAPS[gap], className ?? 'p-4')}
    >
      {children}
    </View>
  );
}

/** Canvas .btn.g with the bad colour (Cancel plan): text only, red. */
export function DangerTextButton({
  label,
  onPress,
  full = false,
}: {
  label: string;
  onPress: () => void;
  full?: boolean;
}) {
  return (
    <Pressable
      accessibilityRole="button"
      accessibilityLabel={label}
      onPress={onPress}
      className={cn(
        'items-center justify-center hover:bg-subtle active:bg-subtle',
        full ? 'min-h-12 w-full rounded-xl' : 'min-h-10 rounded-lg px-3.5',
      )}
    >
      <Text tone="error" className={cn('font-bold', !full && 'text-[14px]')}>
        {label}
      </Text>
    </Pressable>
  );
}
