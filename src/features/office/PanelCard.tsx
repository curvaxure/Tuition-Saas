import type { ReactNode } from 'react';
import { Pressable, ScrollView, View } from 'react-native';

import { Card, Text } from '@/components/ui';
import { cn } from '@/lib/cn';

/**
 * Canvas web panel: a flat card (.card padding 0) with its head row (.ph:
 * 16/16/8 padding, a 17/22 title and a link or note on the right).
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
      {title || right ? (
        <View className="flex-row items-center justify-between gap-2 px-4 pb-2 pt-4">
          {title ? (
            <Text accessibilityRole="header" variant="heading" className="flex-1">
              {title}
            </Text>
          ) : (
            <View className="flex-1" />
          )}
          {typeof right === 'string' ? (
            <Text variant="small" tone="muted">
              {right}
            </Text>
          ) : (
            right
          )}
        </View>
      ) : null}
      {children}
    </Card>
  );
}

export interface TableColumn {
  key: string;
  label: string;
  align?: 'left' | 'right';
  /** Relative width (flex grow); default 1. */
  grow?: number;
}

/**
 * Canvas .tbl: 12 bold uppercase muted heads (10/14 padding), 12/14 cells,
 * a hairline under every row; a selected row is tinted (.tbl tr.sel).
 * Scrolls sideways when the window is narrower than the columns.
 */
export function DataTable<Row>({
  columns,
  rows,
  rowKey,
  renderCell,
  onRowPress,
  rowLabel,
  selectedKey,
  minWidth = 640,
}: {
  columns: TableColumn[];
  rows: readonly Row[];
  rowKey: (row: Row) => string;
  renderCell: (row: Row, column: TableColumn) => ReactNode;
  onRowPress?: (row: Row) => void;
  /** Spoken label of a pressable row. */
  rowLabel?: (row: Row) => string;
  selectedKey?: string | null;
  minWidth?: number;
}) {
  const cell = (column: TableColumn) =>
    cn('min-w-0 justify-center px-3.5', column.align === 'right' && 'items-end');
  return (
    <ScrollView
      horizontal
      showsHorizontalScrollIndicator={false}
      contentContainerClassName="min-w-full"
    >
      <View className="w-full" style={{ minWidth }}>
        <View className="flex-row border-b border-default py-2.5">
          {columns.map((column) => (
            <View key={column.key} className={cell(column)} style={{ flex: column.grow ?? 1 }}>
              <Text
                tone="muted"
                numberOfLines={1}
                className="font-bold text-caption uppercase tracking-eyebrow"
              >
                {column.label}
              </Text>
            </View>
          ))}
        </View>
        {rows.map((row) => {
          const key = rowKey(row);
          const content = columns.map((column) => {
            const value = renderCell(row, column);
            return (
              <View key={column.key} className={cell(column)} style={{ flex: column.grow ?? 1 }}>
                {typeof value === 'string' ? (
                  <Text numeric numberOfLines={1}>
                    {value}
                  </Text>
                ) : (
                  value
                )}
              </View>
            );
          });
          const rowClass = cn(
            'min-h-12 flex-row items-center border-b border-default py-3',
            selectedKey === key && 'bg-accent-soft',
          );
          return onRowPress ? (
            <Pressable
              key={key}
              accessibilityRole="button"
              accessibilityLabel={rowLabel?.(row)}
              onPress={() => onRowPress(row)}
              className={cn(rowClass, selectedKey !== key && 'hover:bg-subtle active:bg-subtle')}
            >
              {content}
            </Pressable>
          ) : (
            <View key={key} className={rowClass}>
              {content}
            </View>
          );
        })}
      </View>
    </ScrollView>
  );
}
