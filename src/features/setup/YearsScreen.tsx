import { zodResolver } from '@hookform/resolvers/zod';
import { CalendarCheck, CalendarDays } from 'lucide-react-native';
import { useState } from 'react';
import { useForm } from 'react-hook-form';
import { useTranslation } from 'react-i18next';
import { View } from 'react-native';
import type { z } from 'zod';

import { Button, Card, Select, Text, useToast } from '@/components/ui';
import { useCopyYearSetup } from '@/features/promotion/queries';
import { useAcademicYears } from '@/features/shell/queries';
import { formatDate, todayIst } from '@/lib/dates';
import type { AcademicYear } from '@/services/api';
import type { CopyResult } from '@/services/rolloverApi';

import { FormDateField, FormTextField, useSaveError } from '@/components/formFields';
import { ManageForm, ManagePage } from './manage';
import { useSaveYear, useSetCurrentYear } from './queries';
import { yearSchema, type YearForm } from './schema';

/**
 * Centre head: academic years (June to May, shared by every branch),
 * canvas SA-Years. One is current; staff screens open on it, and past
 * years are read-only. Years are never deleted, so the current one shows
 * the canvas lock note and others offer "Make current".
 */
export function YearsScreen() {
  const { t } = useTranslation();
  const toast = useToast();
  const years = useAcademicYears();
  const makeCurrent = useSetCurrentYear();
  const makeCurrentError = useSaveError(makeCurrent.error);
  const all = years.data ?? [];
  const byId = new Map(all.map((year) => [year.id, year]));
  const today = todayIst();
  const status = (year: AcademicYear) =>
    t(
      year.isCurrent
        ? 'setup.years.current'
        : year.startsOn > today
          ? 'setup.years.upcoming'
          : 'setup.years.closed',
    );

  const onMakeCurrent = async (year: AcademicYear) => {
    try {
      await makeCurrent.mutateAsync(year.id);
    } catch {
      return;
    }
    toast.show(t('setup.years.madeCurrent', { label: year.label }));
  };

  return (
    <ManagePage
      icon={CalendarDays}
      iconTone="y"
      labels={{
        add: t('setup.years.add'),
        search: t('setup.years.search'),
        count: t('setup.years.count', { count: all.length }),
        name: t('setup.years.label'),
        pickTitle: t('setup.years.pickTitle'),
        pickBody: t('setup.years.pickBody'),
        empty: t('setup.years.empty'),
        noMatch: t('setup.years.noMatch'),
      }}
      columns={[t('setup.years.startsOn'), t('setup.years.endsOn'), t('setup.manage.status')]}
      rows={all.map((year) => ({
        key: year.id,
        title: year.label,
        subtitle: `${formatDate(year.startsOn)} · ${status(year)}`,
        cells: [formatDate(year.startsOn), formatDate(year.endsOn), status(year)],
      }))}
      pending={years.isPending}
      error={years.isError}
      onRetry={() => void years.refetch()}
      detail={(key) => {
        const year = byId.get(key);
        if (!year) return null;
        return {
          title: year.label,
          subtitle: `${formatDate(year.startsOn)} – ${formatDate(year.endsOn)}`,
          fields: [
            { label: t('setup.years.label'), value: year.label },
            { label: t('setup.years.startsOn'), value: formatDate(year.startsOn) },
            { label: t('setup.years.endsOn'), value: formatDate(year.endsOn) },
            { label: t('setup.manage.status'), value: status(year) },
          ],
          lock: year.isCurrent ? t('setup.years.currentLock', { label: year.label }) : undefined,
          extra: year.isCurrent ? undefined : (
            <View className="gap-2">
              {makeCurrentError ? (
                <Text tone="error" accessibilityRole="alert">
                  {makeCurrentError}
                </Text>
              ) : null}
              <Button
                label={t('setup.years.makeCurrent')}
                icon={CalendarCheck}
                variant="secondary"
                loading={makeCurrent.isPending && makeCurrent.variables === year.id}
                onPress={() => void onMakeCurrent(year)}
              />
            </View>
          ),
        };
      }}
      form={(key, done) => (
        <YearEditor key={key ?? 'new'} year={key ? (byId.get(key) ?? null) : null} onDone={done} />
      )}
      footer={all.length > 1 ? <CopySetupCard years={all} /> : null}
    />
  );
}

function YearEditor({ year, onDone }: { year: AcademicYear | null; onDone: () => void }) {
  const { t } = useTranslation();
  const toast = useToast();
  const save = useSaveYear();
  const saveError = useSaveError(save.error);
  const { control, handleSubmit } = useForm<YearForm, unknown, z.output<typeof yearSchema>>({
    resolver: zodResolver(yearSchema),
    defaultValues: {
      label: year?.label ?? '',
      startsOn: year?.startsOn ?? '',
      endsOn: year?.endsOn ?? '',
    },
  });

  const onSave = handleSubmit(async (values) => {
    try {
      await save.mutateAsync({ id: year?.id ?? null, input: values });
    } catch {
      return;
    }
    toast.show(t('setup.saved'));
    onDone();
  });

  return (
    <ManageForm
      title={t(year ? 'setup.years.edit' : 'setup.years.add')}
      saveLabel={t(year ? 'setup.manage.saveChanges' : 'setup.years.add')}
      onSave={() => void onSave()}
      onCancel={onDone}
      saving={save.isPending}
      errorMessage={saveError}
    >
      <FormTextField
        control={control}
        name="label"
        label={t('setup.years.label')}
        hint={t('setup.years.labelHint')}
        maxLength={7}
      />
      <View className="gap-3.5">
        <FormDateField control={control} name="startsOn" label={t('setup.years.startsOn')} />
        <FormDateField control={control} name="endsOn" label={t('setup.years.endsOn')} />
      </View>
    </ManageForm>
  );
}

/**
 * Copies every branch's batches (with subjects and fees) from one year
 * into a later one, ready for promotion. Batches already there by name
 * are left alone, so it can be run again.
 */
function CopySetupCard({ years }: { years: AcademicYear[] }) {
  const { t } = useTranslation();
  const copy = useCopyYearSetup();
  const error = useSaveError(copy.error);
  const byStart = [...years].sort((a, b) => a.startsOn.localeCompare(b.startsOn));
  const current = years.find((y) => y.isCurrent) ?? byStart[0];
  const [fromId, setFromId] = useState(current?.id ?? '');
  const from = years.find((y) => y.id === fromId);
  const later = byStart.filter((y) => from && y.startsOn > from.startsOn);
  const [toId, setToId] = useState('');
  const to = later.find((y) => y.id === toId) ?? later[0];
  const [result, setResult] = useState<CopyResult[] | null>(null);

  return (
    <Card className="gap-3">
      <Text variant="heading">{t('setup.years.copyTitle')}</Text>
      <Text tone="secondary">{t('setup.years.copyHelp')}</Text>
      <View className="gap-4 tablet:flex-row">
        <View className="tablet:flex-1">
          <Select
            variant="field"
            label={t('setup.years.copyFrom')}
            options={byStart.map((y) => ({ value: y.id, label: y.label }))}
            value={fromId}
            onChange={(v) => {
              setFromId(v);
              setResult(null);
            }}
          />
        </View>
        <View className="tablet:flex-1">
          <Select
            variant="field"
            label={t('setup.years.copyTo')}
            placeholder={t('setup.years.copyNoLater')}
            options={later.map((y) => ({ value: y.id, label: y.label }))}
            value={to?.id ?? ''}
            onChange={(v) => {
              setToId(v);
              setResult(null);
            }}
          />
        </View>
      </View>
      {error ? (
        <Text tone="error" accessibilityRole="alert">
          {error}
        </Text>
      ) : null}
      <View className="flex-row">
        <Button
          label={t('setup.years.copy')}
          disabled={!from || !to}
          loading={copy.isPending}
          onPress={() =>
            from && to
              ? copy.mutate({ fromYearId: from.id, toYearId: to.id }, { onSuccess: setResult })
              : undefined
          }
        />
      </View>
      {result ? (
        result.length === 0 ? (
          <Text>{t('setup.years.copyNothing')}</Text>
        ) : (
          <View className="gap-1" accessibilityLiveRegion="polite">
            {result.map((row) => (
              <Text key={row.branchId}>
                {t('setup.years.copyResult', {
                  branch: row.branchName,
                  copied: row.batchesCopied,
                  skipped: row.batchesSkipped,
                  fees: row.feesCopied,
                })}
              </Text>
            ))}
          </View>
        )
      ) : null}
    </Card>
  );
}
