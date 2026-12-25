import { History, Pencil, Plus, Trash2, X, type LucideIcon } from 'lucide-react-native';
import { router } from 'expo-router';
import { useState } from 'react';
import { useTranslation } from 'react-i18next';
import { Pressable, ScrollView, View } from 'react-native';

import { QueryView } from '@/components/editor';
import { FilterButton } from '@/components/filterButton';
import { ListSearch } from '@/components/listSearch';
import {
  Avatar,
  Button,
  DateField,
  EmptyState,
  IconTile,
  Text,
  type IconTileTone,
} from '@/components/ui';
import { useWorkingBranch } from '@/features/setup/parts';
import { TableCard } from '@/features/setup/tableCard';
import { formatMoment } from '@/lib/dates';
import { matchesText } from '@/lib/search';
import { useBreakpoint } from '@/lib/useBreakpoint';
import type { AuditEntry } from '@/services/auditApi';

import { useAuditLog, useAuditTables } from './queries';

const ALL = 'all';

/** "fee_plans" → "Fee plans". Table names are technical, so they are not translated. */
export function tableLabel(name: string): string {
  const words = name.replace(/_/g, ' ');
  return words.charAt(0).toUpperCase() + words.slice(1);
}

/** A stored value as short text. */
export function valueText(value: unknown): string {
  if (value === null || value === undefined) return '–';
  const text = typeof value === 'string' ? value : JSON.stringify(value);
  return text.length > 80 ? `${text.slice(0, 79)}…` : text;
}

/**
 * Who changed what: the SuperAdmin sees every branch (or the one picked
 * in the top bar); an Admin sees their branch. Filter by table and day;
 * open a row for the fields.
 */
/** Who, where, and the text values before and after (names, titles, reasons). */
function auditText(row: AuditEntry): string[] {
  const values = [row.before, row.after].flatMap((record) =>
    record
      ? Object.values(record).filter((value): value is string => typeof value === 'string')
      : [],
  );
  return [row.actorName ?? '', row.branchName ?? '', ...(row.changed ?? []), ...values];
}

export function AuditLogScreen() {
  const { t } = useTranslation();
  const wide = useBreakpoint() !== 'phone';
  const { branchId, loading } = useWorkingBranch();
  const [table, setTable] = useState(ALL);
  const [day, setDay] = useState('');
  const [query, setQuery] = useState('');
  const filter = { branchId, table: table === ALL ? null : table, day: day || null };
  const log = useAuditLog(filter, !loading);
  const tables = useAuditTables();
  const loaded = log.data?.pages.flat() ?? [];
  // The search runs on the entries loaded so far; "Show older" loads more.
  const rows = loaded.filter((row) => matchesText(query, auditText(row)));

  return (
    <ScrollView contentContainerClassName="w-full max-w-content self-center gap-3 px-4 pb-7 pt-2 tablet:gap-4.5 tablet:px-8 tablet:pb-10">
      <View className="flex-row flex-wrap items-center gap-2">
        <Text variant="small" tone="muted" className="min-w-0 max-w-reading flex-1">
          {t('audit.about')}
        </Text>
        {/* Canvas side nav "Recently deleted": reached from here until the nav lists it. */}
        <Button
          label={t('deleted.title')}
          icon={Trash2}
          variant="ghost"
          size="sm"
          onPress={() => router.push('/staff/audit-log/deleted' as never)}
        />
      </View>
      {/* Canvas: search with a filter button; the day sits beside it (W-A-Audit). */}
      <View className="gap-3 tablet:flex-row tablet:items-center">
        <View className="tablet:flex-1">
          <ListSearch
            value={query}
            onChangeText={setQuery}
            hint={t('audit.searchHint')}
            filter={
              <FilterButton
                title={t('audit.table')}
                options={[
                  { value: ALL, label: t('audit.allTables') },
                  ...(tables.data ?? []).map((name) => ({ value: name, label: tableLabel(name) })),
                ]}
                value={table}
                onChange={setTable}
              />
            }
          />
        </View>
        <View className="flex-row items-end gap-2 tablet:w-72">
          <DateField
            label={t('audit.day')}
            value={day}
            onChange={setDay}
            placeholder={t('audit.anyDay')}
            doneLabel={t('setup.save')}
            className="flex-1"
          />
          {day ? (
            <Button
              label={t('audit.clearDay')}
              icon={X}
              variant="ghost"
              onPress={() => setDay('')}
            />
          ) : null}
        </View>
      </View>
      <QueryView
        pending={loading || log.isPending}
        error={log.isError}
        onRetry={() => void log.refetch()}
      >
        {loaded.length === 0 ? (
          <EmptyState icon={History} message={t('audit.none')} />
        ) : (
          <View className="gap-3">
            {rows.length === 0 ? (
              <EmptyState icon={History} message={t('audit.noMatchLoaded')} />
            ) : wide ? (
              <AuditTable rows={rows} />
            ) : (
              <View>
                {rows.map((row, index) => (
                  <AuditRow key={row.id} row={row} last={index === rows.length - 1} />
                ))}
              </View>
            )}
            {log.hasNextPage ? (
              <View className="flex-row">
                <Button
                  label={t('audit.more')}
                  variant="secondary"
                  loading={log.isFetchingNextPage}
                  onPress={() => void log.fetchNextPage()}
                />
              </View>
            ) : null}
          </View>
        )}
      </QueryView>
    </ScrollView>
  );
}

const ACTION_LOOK: Record<AuditEntry['action'], { icon: LucideIcon; tone: IconTileTone }> = {
  insert: { icon: Plus, tone: 'g' },
  update: { icon: Pencil, tone: 'b' },
  delete: { icon: Trash2, tone: 'r' },
};

/** The fields shown when a row opens: changed ones, or all of an added or removed row. */
function fieldsOf(row: AuditEntry): string[] {
  return row.action === 'update'
    ? (row.changed ?? [])
    : Object.keys((row.action === 'delete' ? row.before : row.after) ?? {}).filter(
        (key) => !['created_at', 'updated_at'].includes(key),
      );
}

function fieldLine(row: AuditEntry, key: string): string {
  return row.action === 'update'
    ? `${key}: ${valueText(row.before?.[key])} → ${valueText(row.after?.[key])}`
    : `${key}: ${valueText((row.action === 'delete' ? row.before : row.after)?.[key])}`;
}

/** Canvas A-AuditLog: a timeline entry (tile and rail, what, when, who). */
function AuditRow({ row, last }: { row: AuditEntry; last: boolean }) {
  const { t } = useTranslation();
  const [open, setOpen] = useState(false);
  const fields = fieldsOf(row);
  const look = ACTION_LOOK[row.action];
  const summary =
    row.action === 'update'
      ? fields.length > 0
        ? t('audit.changed', { fields: fields.join(', ') })
        : t('audit.noFieldChange')
      : '';

  return (
    <View className="flex-row gap-3">
      <View className="items-center">
        <IconTile icon={look.icon} tone={look.tone} />
        {last ? null : <View className="mt-1 w-0.5 flex-1 bg-line" aria-hidden />}
      </View>
      <View className="flex-1 pb-4">
        <Pressable
          accessibilityRole="button"
          aria-expanded={open}
          onPress={() => setOpen(!open)}
          className="gap-0.5 rounded-lg active:bg-subtle"
        >
          <View className="flex-row items-start justify-between gap-2">
            <Text variant="bodyStrong" className="min-w-0 flex-1">
              {`${t(`audit.action.${row.action}`)} · ${tableLabel(row.tableName)}`}
            </Text>
            <Text variant="caption" tone="muted">
              {formatMoment(row.occurredAt)}
            </Text>
          </View>
          <Text variant="small" tone="muted">
            {[row.actorName ?? t('audit.system'), row.branchName].filter(Boolean).join(' · ')}
          </Text>
          {summary ? (
            <Text variant="small" tone="muted" numberOfLines={1}>
              {summary}
            </Text>
          ) : null}
        </Pressable>
        {open ? (
          <View className="gap-1 pt-2">
            {fields.length === 0 ? (
              <Text variant="small" tone="muted">
                {t('audit.noFieldChange')}
              </Text>
            ) : (
              fields.map((key) => (
                <Text key={key} variant="small" mono>
                  {fieldLine(row, key)}
                </Text>
              ))
            )}
          </View>
        ) : null}
      </View>
    </View>
  );
}

/** Canvas W-A-Audit: the "Changes" table (When, Who, What, Details). */
function AuditTable({ rows }: { rows: readonly AuditEntry[] }) {
  const { t } = useTranslation();
  return (
    <TableCard
      title={t('audit.changes')}
      columns={[
        { key: 'when', label: t('audit.col.when'), width: 'w-36' },
        { key: 'who', label: t('audit.col.who'), width: 'w-64' },
        { key: 'what', label: t('audit.col.what') },
        { key: 'details', label: t('audit.col.details'), width: 'min-w-48 flex-2' },
      ]}
      rows={rows.map((row) => {
        const who = row.actorName ?? t('audit.system');
        const fields = fieldsOf(row);
        return {
          key: String(row.id),
          cells: {
            when: formatMoment(row.occurredAt),
            who: (
              <View className="flex-row items-center gap-2">
                <Avatar name={who} size="sm" tone="soft" />
                <Text numberOfLines={1} className="flex-1">
                  {who}
                </Text>
              </View>
            ),
            what: (
              <Text variant="bodyStrong" numberOfLines={1}>
                {`${t(`audit.action.${row.action}`)} · ${tableLabel(row.tableName)}`}
              </Text>
            ),
            details: (
              <Text variant="small" tone="secondary" numberOfLines={2}>
                {[row.branchName, ...fields.slice(0, 3).map((key) => fieldLine(row, key))]
                  .filter(Boolean)
                  .join(' · ') || t('audit.noFieldChange')}
              </Text>
            ),
          },
        };
      })}
    />
  );
}
