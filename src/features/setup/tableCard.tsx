// Canvas web table card (W-A-*, W-SA-*): a card with a `.ph` heading row
// (16/16/8 padding, 17/22 title and an optional action) over a `.tbl`
// table (uppercase 12 px heads, hairline rows, 12/14 cell padding). Wide
// screens only; phones show cards or rows instead.
import type { ReactNode } from 'react';
import { Pressable, ScrollView, View } from 'react-native';

import { Card, Heading, Text } from '@/components/ui';
import { cn } from '@/lib/cn';

export interface TableColumn {
  key: string;
  label: string;
  /** Shares the row (default), or a fixed width class (`w-36`). */
  width?: string;
  align?: 'left' | 'right';
}

export interface TableRow {
  key: string;
  cells: Record<string, ReactNode>;
  onPress?: () => void;
  selected?: boolean;
  accessibilityLabel?: string;
}

export function TableCard({
  title,
  action,
  columns,
  rows,
  empty,
}: {
  title?: string;
  /** Right side of the heading row (a link or a small button). */
  action?: ReactNode;
  columns: readonly TableColumn[];
  rows: readonly TableRow[];
  /** Shown under the heads when there are no rows. */
  empty?: ReactNode;
}) {
  const cell = (column: TableColumn) =>
    cn('px-3.5 py-3', column.width ?? 'min-w-36 flex-1', column.align === 'right' && 'items-end');
  return (
    <Card padded={false}>
      {title || action ? (
        <View className="flex-row items-center justify-between gap-2 px-4 pb-2 pt-4">
          {title ? <Heading variant="heading">{title}</Heading> : <View />}
          {action}
        </View>
      ) : null}
      <ScrollView horizontal contentContainerClassName="min-w-full flex-col">
        <View className="flex-row border-b border-default">
          {columns.map((column) => (
            <View key={column.key} className={cn(cell(column), 'py-2.5')}>
              <Text tone="muted" className="font-bold text-caption uppercase tracking-eyebrow">
                {column.label}
              </Text>
            </View>
          ))}
        </View>
        {rows.map((row) => {
          const content = columns.map((column) => {
            const value = row.cells[column.key];
            return (
              <View key={column.key} className={cell(column)}>
                {typeof value === 'string' ? <Text numberOfLines={1}>{value}</Text> : value}
              </View>
            );
          });
          const box = cn(
            'flex-row items-center border-b border-default',
            row.selected && 'bg-accent-soft',
            row.onPress && !row.selected && 'hover:bg-subtle active:bg-subtle',
          );
          return row.onPress ? (
            <Pressable
              key={row.key}
              accessibilityRole="button"
              accessibilityLabel={row.accessibilityLabel}
              onPress={row.onPress}
              className={box}
            >
              {content}
            </Pressable>
          ) : (
            <View key={row.key} className={box}>
              {content}
            </View>
          );
        })}
      </ScrollView>
      {rows.length === 0 && empty ? <View className="p-8">{empty}</View> : null}
    </Card>
  );
}
