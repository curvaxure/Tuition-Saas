// Console page frame and small pieces (canvas W-P-*: .main, .wtop, stat
// cards, tables).
import type { ReactNode } from 'react';
import { Search } from 'lucide-react-native';
import { Pressable, ScrollView, TextInput, View } from 'react-native';

import { Icon, Text } from '@/components/ui';
import { Tile } from '@/features/billing/parts';
import { cn } from '@/lib/cn';
import { useBreakpoint } from '@/lib/useBreakpoint';
import { useTheme } from '@/theme/ThemeProvider';

/** Canvas .main + .wtop: title (24 px), one line under it, actions on the right. */
export function ConsolePage({
  title,
  subtitle,
  actions,
  children,
}: {
  title: ReactNode;
  subtitle?: string;
  actions?: ReactNode;
  children: ReactNode;
}) {
  const phone = useBreakpoint() === 'phone';
  return (
    <ScrollView
      contentContainerClassName={cn(
        'w-full gap-[18px]',
        phone ? 'px-4 pb-8 pt-4' : 'px-8 pb-10 pt-6',
      )}
    >
      <View className="gap-2.5 flex-row flex-wrap items-center">
        <View className="min-w-0 flex-1">
          {typeof title === 'string' ? (
            <Text
              accessibilityRole="header"
              className="font-bold text-[24px] leading-[30px] tracking-[-0.3px]"
            >
              {title}
            </Text>
          ) : (
            title
          )}
          {subtitle ? (
            <Text variant="small" tone="muted">
              {subtitle}
            </Text>
          ) : null}
        </View>
        {actions}
      </View>
      {children}
    </ScrollView>
  );
}

/** Canvas stat card: caption, big number, small line. */
export function StatCard({
  caption,
  value,
  note,
}: {
  caption: string;
  value: string;
  note?: string;
}) {
  return (
    <View className="min-w-36 flex-1">
      <Tile gap={0.5}>
        <Text variant="caption" tone="muted">
          {caption}
        </Text>
        <Text numeric className="font-bold text-[28px] leading-[34px] tracking-[-0.5px]">
          {value}
        </Text>
        {note ? (
          <Text variant="small" tone="muted">
            {note}
          </Text>
        ) : null}
      </Tile>
    </View>
  );
}

/** A row of stat cards (canvas .g4): wraps on narrow screens. */
export function StatRow({ children }: { children: ReactNode }) {
  return <View className="flex-row flex-wrap gap-3.5">{children}</View>;
}

/** Canvas .md: main column and a 380 px side column on desktop. */
export function MainAndSide({ main, side }: { main: ReactNode; side: ReactNode }) {
  const desktop = useBreakpoint() === 'desktop';
  return (
    <View className={desktop ? 'flex-row items-start gap-[18px]' : 'gap-[18px]'}>
      <View className={desktop ? 'min-w-0 flex-1 gap-[18px]' : 'gap-[18px]'}>{main}</View>
      <View className={desktop ? 'w-[380px] gap-4' : 'gap-4'}>{side}</View>
    </View>
  );
}

export interface Column {
  label: string;
  /** Fixed width in px (others share the rest). */
  width?: number;
  align?: 'left' | 'right';
}

/** Canvas .tbl: uppercase heads, hairline rows; scrolls sideways on phones. */
export function Table({ columns, rows }: { columns: Column[]; rows: ReactNode[][] }) {
  const cell = (column: Column) => ({
    style: column.width ? { width: column.width } : { flex: 1, minWidth: 120 },
    className: cn('px-3.5 py-3', column.align === 'right' && 'items-end'),
  });
  return (
    <ScrollView horizontal contentContainerClassName="min-w-full flex-col">
      <View className="flex-row border-b border-default">
        {columns.map((column) => (
          <View key={column.label || 'actions'} {...cell(column)}>
            <Text tone="muted" className="font-bold text-[12px] uppercase tracking-[0.5px]">
              {column.label}
            </Text>
          </View>
        ))}
      </View>
      {rows.map((row, index) => (
        // Rows have no stable id here; the caller's order is the key.
        <View key={index} className="flex-row items-center border-b border-default">
          {row.map((content, i) => (
            <View key={columns[i]?.label || `c${i}`} {...cell(columns[i] ?? { label: '' })}>
              {typeof content === 'string' ? <Text>{content}</Text> : content}
            </View>
          ))}
        </View>
      ))}
    </ScrollView>
  );
}

/** Canvas .fchip: a pill filter; on = ink. */
export function FilterChip({
  label,
  count,
  on,
  onPress,
}: {
  label: string;
  count?: number;
  on: boolean;
  onPress: () => void;
}) {
  return (
    <Pressable
      accessibilityRole="button"
      aria-pressed={on}
      onPress={onPress}
      className={cn(
        'h-9 flex-row items-center gap-1.5 rounded-full border px-3.5',
        on ? 'border-ink bg-ink' : 'border-strong bg-surface hover:bg-subtle',
      )}
    >
      <Text tone={on ? 'inverse' : 'secondary'} className="font-semibold text-[14px]">
        {label}
      </Text>
      {count === undefined ? null : (
        <Text numeric tone={on ? 'inverse' : 'muted'} className="text-[14px]">
          {String(count)}
        </Text>
      )}
    </Pressable>
  );
}

/** Canvas .search: subtle pill with a magnifier. */
export function SearchPill({
  value,
  onChangeText,
  label,
  placeholder,
}: {
  value: string;
  onChangeText: (text: string) => void;
  label: string;
  placeholder: string;
}) {
  const { colors } = useTheme();
  return (
    <View className="h-[46px] flex-row items-center gap-2 rounded-xl bg-subtle px-3.5">
      <Icon icon={Search} size={20} tone="muted" />
      <TextInput
        accessibilityLabel={label}
        placeholder={placeholder}
        placeholderTextColor={colors['--text-muted']}
        value={value}
        onChangeText={onChangeText}
        autoCapitalize="none"
        autoCorrect={false}
        className="min-w-0 flex-1 font-sans text-body text-primary"
      />
    </View>
  );
}

/** Canvas .seg: segments on the subtle track (console tabs). */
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
    <ScrollView horizontal showsHorizontalScrollIndicator={false} className="grow-0">
      <View role="group" aria-label={label} className="flex-row gap-1 rounded-xl bg-subtle p-1">
        {options.map((option) => {
          const on = option.value === value;
          return (
            <Pressable
              key={option.value}
              accessibilityRole="button"
              aria-pressed={on}
              onPress={() => onChange(option.value)}
              className={cn(
                'h-[38px] items-center justify-center rounded-[10px] px-4',
                on && 'bg-surface shadow-sm',
              )}
            >
              <Text
                tone={on ? 'primary' : 'muted'}
                numberOfLines={1}
                className="font-semibold text-[14px] leading-[18px]"
              >
                {option.label}
              </Text>
            </Pressable>
          );
        })}
      </View>
    </ScrollView>
  );
}

/** A caption, a bold line and a small line (canvas .card with .cap / b / .small). */
export function FactCard({
  caption,
  value,
  note,
  children,
}: {
  caption: string;
  value?: string;
  note?: string;
  children?: ReactNode;
}) {
  return (
    <View className="min-w-48 flex-1">
      <Tile gap={1}>
        <Text variant="caption" tone="muted">
          {caption}
        </Text>
        {value ? <Text className="font-bold">{value}</Text> : null}
        {children}
        {note ? (
          <Text variant="small" tone="muted">
            {note}
          </Text>
        ) : null}
      </Tile>
    </View>
  );
}
