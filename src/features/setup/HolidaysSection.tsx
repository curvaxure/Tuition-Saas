import { zodResolver } from '@hookform/resolvers/zod';
import { CalendarOff } from 'lucide-react-native';
import type { ReactNode } from 'react';
import { useForm, useWatch } from 'react-hook-form';
import { useTranslation } from 'react-i18next';
import { View } from 'react-native';
import type { z } from 'zod';

import { Text, useToast } from '@/components/ui';
import { daysInRange, formatDate, formatDateRange } from '@/lib/dates';
import type { AcademicYear } from '@/services/api';
import type { Batch, HolidayRow } from '@/services/setupApi';

import { FormDateField, FormPickList, FormTextField, useSaveError } from '@/components/formFields';
import { ManageForm, ManagePage } from './manage';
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
  nav,
}: {
  branchId: string;
  year: AcademicYear;
  canEdit: boolean;
  nav?: ReactNode;
}) {
  const { t } = useTranslation();
  const toast = useToast();
  const holidays = useHolidays(branchId, year.id);
  const batches = useBatches(branchId, year.id);
  const remove = useDeleteHolidays(branchId, year.id);
  const batchName = new Map((batches.data ?? []).map((batch) => [batch.id, batch.name]));
  const groups = groupHolidays(holidays.data ?? []);
  const byKey = new Map(groups.map((group) => [group.key, group]));
  const hasBatches = (batches.data?.length ?? 0) > 0;
  const when = (group: HolidayGroup) =>
    `${formatDateRange(group.startsOn, group.endsOn)} · ${t('setup.holidays.days', {
      count: daysInRange(group.startsOn, group.endsOn),
    })}`;
  const appliesTo = (group: HolidayGroup) =>
    group.batchIds.length === (batches.data?.length ?? -1)
      ? t('setup.holidays.allBatches')
      : group.batchIds.map((id) => batchName.get(id) ?? '').join(', ');

  return (
    <ManagePage
      nav={nav}
      notice={
        batches.data && !hasBatches ? (
          <Text tone="secondary">{t('setup.holidays.needBatches')}</Text>
        ) : null
      }
      icon={CalendarOff}
      iconTone="r"
      canEdit={canEdit}
      canAdd={hasBatches}
      labels={{
        add: t('setup.holidays.add'),
        search: t('setup.holidays.search'),
        count: t('setup.holidays.count', { count: groups.length }),
        name: t('setup.holidays.reason'),
        pickTitle: t('setup.holidays.pickTitle'),
        pickBody: t('setup.holidays.pickBody'),
        empty: t('setup.holidays.empty'),
        noMatch: t('setup.holidays.noMatch'),
      }}
      columns={[t('setup.holidays.dates'), t('setup.holidays.appliesTo')]}
      rows={groups.map((group) => ({
        key: group.key,
        title: group.reason,
        subtitle: `${when(group)} · ${appliesTo(group)}`,
        cells: [formatDateRange(group.startsOn, group.endsOn), appliesTo(group)],
      }))}
      pending={holidays.isPending || batches.isPending}
      error={holidays.isError || batches.isError}
      onRetry={() => void Promise.all([holidays.refetch(), batches.refetch()])}
      detail={(key) => {
        const group = byKey.get(key);
        if (!group) return null;
        return {
          title: group.reason,
          subtitle: when(group),
          fields: [
            { label: t('setup.holidays.reason'), value: group.reason },
            { label: t('setup.holidays.from'), value: formatDate(group.startsOn) },
            { label: t('setup.holidays.to'), value: formatDate(group.endsOn) },
            { label: t('setup.holidays.appliesTo'), value: appliesTo(group) },
          ],
        };
      }}
      form={(key, done) =>
        batches.data ? (
          <HolidayEditor
            key={key ?? 'new'}
            branchId={branchId}
            year={year}
            batches={batches.data}
            holiday={key ? (byKey.get(key) ?? null) : null}
            onDone={done}
          />
        ) : null
      }
      danger={(key) => {
        const group = byKey.get(key);
        if (!group) return null;
        return {
          label: t('setup.holidays.delete'),
          confirmTitle: t('setup.manage.deleteTitle', { name: group.reason }),
          body: t('setup.holidays.deleteConfirm'),
          confirmLabel: t('setup.holidays.delete'),
          run: async () => {
            await remove.mutateAsync(group.ids);
            toast.show(t('setup.holidays.deleted'));
          },
        };
      }}
    />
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
  const saveError = useSaveError(save.error);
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

  return (
    <ManageForm
      title={t(holiday ? 'setup.holidays.edit' : 'setup.holidays.add')}
      saveLabel={t(holiday ? 'setup.manage.saveChanges' : 'setup.holidays.add')}
      onSave={() => void onSave()}
      onCancel={onDone}
      saving={save.isPending}
      errorMessage={saveError}
    >
      <FormTextField
        control={control}
        name="reason"
        label={t('setup.holidays.reason')}
        hint={t('setup.holidays.reasonHint')}
      />
      <View className="gap-3.5">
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
    </ManageForm>
  );
}
