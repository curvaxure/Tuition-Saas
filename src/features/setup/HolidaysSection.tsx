import { zodResolver } from '@hookform/resolvers/zod';
import { CalendarOff } from 'lucide-react-native';
import { useState } from 'react';
import { useForm, useWatch } from 'react-hook-form';
import { useTranslation } from 'react-i18next';
import { View } from 'react-native';
import type { z } from 'zod';

import { Button, Card, EmptyState, ListItem, Text, useToast } from '@/components/ui';
import { daysInRange, formatDateRange } from '@/lib/dates';
import type { AcademicYear } from '@/services/api';
import type { Batch, HolidayRow } from '@/services/setupApi';

import { FormDateField, FormPickList, FormTextField, useSaveError } from '@/components/formFields';
import { EditorCard, QueryView, SectionHeader } from '@/components/editor';
import { useBatches, useDeleteHolidays, useHolidays, useSaveHoliday } from './queries';
import { holidaySchema, type HolidayForm } from './schema';

/** One holiday as the Admin set it: the same dates and reason for several batches. */
interface HolidayGroup {
  key: string;
  startsOn: string;
  endsOn: string;
  reason: string;
  ids: string[];
  batchIds: string[];
}

export function groupHolidays(rows: readonly HolidayRow[]): HolidayGroup[] {
  const groups = new Map<string, HolidayGroup>();
  for (const row of rows) {
    const key = `${row.startsOn}|${row.endsOn}|${row.reason.trim().toLowerCase()}`;
    const group = groups.get(key);
    if (group) {
      group.ids.push(row.id);
      group.batchIds.push(row.batchId);
    } else {
      groups.set(key, {
        key,
        startsOn: row.startsOn,
        endsOn: row.endsOn,
        reason: row.reason,
        ids: [row.id],
        batchIds: [row.batchId],
      });
    }
  }
  return [...groups.values()].sort((a, b) => a.startsOn.localeCompare(b.startsOn));
}

/**
 * Holiday calendar per batch (Classes 10-12 get fewer holidays): pick the
 * dates and tick the batches, e.g. a long Diwali break for Classes 1-8 and
 * a short one for 9-12.
 */
export function HolidaysSection({
  branchId,
  year,
  canEdit,
}: {
  branchId: string;
  year: AcademicYear;
  canEdit: boolean;
}) {
  const { t } = useTranslation();
  const holidays = useHolidays(branchId, year.id);
  const batches = useBatches(branchId, year.id);
  const [editing, setEditing] = useState<HolidayGroup | 'new' | null>(null);
  const batchName = new Map((batches.data ?? []).map((batch) => [batch.id, batch.name]));
  const groups = groupHolidays(holidays.data ?? []);
  const hasBatches = (batches.data?.length ?? 0) > 0;

  return (
    <View className="gap-3">
      <SectionHeader
        title={t('setup.holidays.title')}
        actionLabel={editing || !canEdit || !hasBatches ? undefined : t('setup.holidays.add')}
        onAction={() => setEditing('new')}
      />
      {batches.data && !hasBatches ? (
        <Text tone="secondary">{t('setup.holidays.needBatches')}</Text>
      ) : null}
      {editing && batches.data ? (
        <HolidayEditor
          key={editing === 'new' ? 'new' : editing.key}
          branchId={branchId}
          year={year}
          batches={batches.data}
          holiday={editing === 'new' ? null : editing}
          onDone={() => setEditing(null)}
        />
      ) : null}
      <QueryView
        pending={holidays.isPending || batches.isPending}
        error={holidays.isError || batches.isError}
        onRetry={() => void Promise.all([holidays.refetch(), batches.refetch()])}
      >
        {groups.length ? (
          <Card padded={false}>
            {groups.map((group) => (
              <ListItem
                key={group.key}
                icon={CalendarOff}
                title={group.reason}
                subtitle={[
                  `${formatDateRange(group.startsOn, group.endsOn)} · ${t('setup.holidays.days', {
                    count: daysInRange(group.startsOn, group.endsOn),
                  })}`,
                  t('setup.holidays.batchList', {
                    batches: group.batchIds.map((id) => batchName.get(id) ?? '').join(', '),
                  }),
                ].join('\n')}
                subtitleLines={3}
                onPress={canEdit ? () => setEditing(group) : undefined}
              />
            ))}
          </Card>
        ) : (
          <EmptyState icon={CalendarOff} message={t('setup.holidays.empty')} />
        )}
      </QueryView>
    </View>
  );
}

function HolidayEditor({
  branchId,
  year,
  batches,
  holiday,
  onDone,
}: {
  branchId: string;
  year: AcademicYear;
  batches: readonly Batch[];
  holiday: HolidayGroup | null;
  onDone: () => void;
}) {
  const { t } = useTranslation();
  const toast = useToast();
  const save = useSaveHoliday(branchId, year.id);
  const remove = useDeleteHolidays(branchId, year.id);
  const saveError = useSaveError(save.error ?? remove.error);
  const [confirmDelete, setConfirmDelete] = useState(false);
  const { control, handleSubmit } = useForm<HolidayForm, unknown, z.output<typeof holidaySchema>>({
    resolver: zodResolver(holidaySchema),
    defaultValues: {
      reason: holiday?.reason ?? '',
      startsOn: holiday?.startsOn ?? '',
      endsOn: holiday?.endsOn ?? '',
      batchIds: holiday?.batchIds ?? [],
    },
  });

  // "To" cannot be before "From", so its picker starts there.
  const startsOn = useWatch({ control, name: 'startsOn' });

  const onSave = handleSubmit(async (values) => {
    try {
      await save.mutateAsync({ replaceIds: holiday?.ids ?? [], ...values });
    } catch {
      return;
    }
    toast.show(t('setup.saved'));
    onDone();
  });

  const onDelete = async () => {
    if (!holiday) return;
    try {
      await remove.mutateAsync(holiday.ids);
    } catch {
      return;
    }
    toast.show(t('setup.holidays.deleted'));
    onDone();
  };

  return (
    <EditorCard
      title={t(holiday ? 'setup.holidays.edit' : 'setup.holidays.add')}
      onSave={() => void onSave()}
      onCancel={onDone}
      saving={save.isPending || remove.isPending}
      errorMessage={saveError}
    >
      <FormTextField
        control={control}
        name="reason"
        label={t('setup.holidays.reason')}
        hint={t('setup.holidays.reasonHint')}
      />
      <View className="gap-4 tablet:flex-row">
        <FormDateField
          control={control}
          name="startsOn"
          label={t('setup.holidays.from')}
          min={year.startsOn}
          max={year.endsOn}
        />
        <FormDateField
          control={control}
          name="endsOn"
          label={t('setup.holidays.to')}
          min={startsOn || year.startsOn}
          max={year.endsOn}
        />
      </View>
      <FormPickList
        control={control}
        name="batchIds"
        label={t('setup.holidays.batches')}
        allLabel={t('setup.holidays.allBatches')}
        groupLabel={(name) => t('setup.holidays.classGroup', { class: name })}
        options={batches.map((batch) => ({
          value: batch.id,
          label: batch.name,
          group: batch.className,
        }))}
      />
      {holiday ? (
        confirmDelete ? (
          <View className="gap-2">
            <Text>{t('setup.holidays.deleteConfirm')}</Text>
            <View className="flex-row flex-wrap gap-2">
              <Button
                label={t('setup.holidays.deleteYes')}
                variant="danger"
                loading={remove.isPending}
                onPress={() => void onDelete()}
              />
              <Button
                label={t('setup.cancel')}
                variant="ghost"
                onPress={() => setConfirmDelete(false)}
              />
            </View>
          </View>
        ) : (
          <Button
            label={t('setup.holidays.delete')}
            variant="danger"
            align="start"
            onPress={() => setConfirmDelete(true)}
          />
        )
      ) : null}
    </EditorCard>
  );
}
