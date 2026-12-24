import { History, X } from 'lucide-react-native';
import { useState } from 'react';
import { useTranslation } from 'react-i18next';
import { Pressable, View } from 'react-native';

import { PageBody, QueryView } from '@/components/editor';
import { ListSearch } from '@/components/listSearch';
import { Button, Card, DateField, EmptyState, Heading, Select, Text } from '@/components/ui';
import { useWorkingBranch } from '@/features/setup/parts';
import { formatMoment } from '@/lib/dates';
import { matchesText } from '@/lib/search';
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
    <PageBody>
      <Heading variant="title">{t('audit.title')}</Heading>
      <Text tone="secondary" className="max-w-reading">
        {t('audit.about')}
      </Text>
      <View className="gap-4 tablet:flex-row tablet:items-end">
        <View className="tablet:w-64">
          <Select
            variant="field"
            label={t('audit.table')}
            value={table}
            onChange={setTable}
            options={[
              { value: ALL, label: t('audit.allTables') },
              ...(tables.data ?? []).map((name) => ({ value: name, label: tableLabel(name) })),
            ]}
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
      <ListSearch value={query} onChangeText={setQuery} hint={t('audit.searchHint')} />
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
            ) : (
              <Card padded={false} className="gap-0">
                {rows.map((row, index) => (
                  <AuditRow key={row.id} row={row} last={index === rows.length - 1} />
                ))}
              </Card>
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
    </PageBody>
  );
}

function AuditRow({ row, last }: { row: AuditEntry; last: boolean }) {
  const { t } = useTranslation();
  const [open, setOpen] = useState(false);
  const fields =
    row.action === 'update'
      ? (row.changed ?? [])
      : Object.keys((row.action === 'delete' ? row.before : row.after) ?? {}).filter(
          (key) => !['created_at', 'updated_at'].includes(key),
        );
  const summary =
    row.action === 'update'
      ? fields.length > 0
        ? t('audit.changed', { fields: fields.join(', ') })
        : t('audit.noFieldChange')
      : '';

  return (
    <View className={last ? undefined : 'border-b border-default'}>
      <Pressable
        accessibilityRole="button"
        aria-expanded={open}
        onPress={() => setOpen(!open)}
        className="min-h-14 justify-center gap-1 px-4 py-2 active:bg-subtle"
      >
        <Text variant="bodyStrong">
          {`${t(`audit.action.${row.action}`)} · ${tableLabel(row.tableName)}`}
        </Text>
        <Text variant="small" tone="secondary">
          {[row.actorName ?? t('audit.system'), formatMoment(row.occurredAt), row.branchName]
            .filter(Boolean)
            .join(' · ')}
        </Text>
        {summary ? (
          <Text variant="small" tone="muted" numberOfLines={1}>
            {summary}
          </Text>
        ) : null}
      </Pressable>
      {open ? (
        <View className="gap-1 px-4 pb-3">
          {fields.length === 0 ? (
            <Text variant="small" tone="muted">
              {t('audit.noFieldChange')}
            </Text>
          ) : (
            fields.map((key) => (
              <Text key={key} variant="small" className="font-mono">
                {row.action === 'update'
                  ? `${key}: ${valueText(row.before?.[key])} → ${valueText(row.after?.[key])}`
                  : `${key}: ${valueText((row.action === 'delete' ? row.before : row.after)?.[key])}`}
              </Text>
            ))
          )}
        </View>
      ) : null}
    </View>
  );
}
