import { zodResolver } from '@hookform/resolvers/zod';
import { CalendarDays } from 'lucide-react-native';
import { useState } from 'react';
import { useForm } from 'react-hook-form';
import { useTranslation } from 'react-i18next';
import { View } from 'react-native';
import type { z } from 'zod';

import {
  Button,
  Card,
  EmptyState,
  ListItem,
  Select,
  StatusLabel,
  Text,
  useToast,
} from '@/components/ui';
import { useCopyYearSetup } from '@/features/promotion/queries';
import { useAcademicYears } from '@/features/shell/queries';
import { formatDate } from '@/lib/dates';
import type { AcademicYear } from '@/services/api';
import type { CopyResult } from '@/services/rolloverApi';

import { FormDateField, FormTextField, useSaveError } from '@/components/formFields';
import { EditorCard, QueryView, SectionHeader, PageBody } from '@/components/editor';
import { useSaveYear, useSetCurrentYear } from './queries';
import { yearSchema, type YearForm } from './schema';

/**
 * SuperAdmin: academic years (June to May, shared by every branch). One
 * is current; staff screens open on it, and past years are read-only.
 */
export function YearsScreen() {
  const { t } = useTranslation();
  const toast = useToast();
  const years = useAcademicYears();
  const makeCurrent = useSetCurrentYear();
  const makeCurrentError = useSaveError(makeCurrent.error);
  const [editing, setEditing] = useState<AcademicYear | 'new' | null>(null);

  const onMakeCurrent = async (year: AcademicYear) => {
    try {
      await makeCurrent.mutateAsync(year.id);
    } catch {
      return;
    }
    toast.show(t('setup.years.madeCurrent', { label: year.label }));
  };

  return (
    <PageBody>
      <View className="gap-3">
        <SectionHeader
          pageTitle
          title={t('setup.years.title')}
          actionLabel={editing ? undefined : t('setup.years.add')}
          onAction={() => setEditing('new')}
        />
        {editing ? (
          <YearEditor
            key={editing === 'new' ? 'new' : editing.id}
            year={editing === 'new' ? null : editing}
            onDone={() => setEditing(null)}
          />
        ) : null}
        {makeCurrentError ? (
          <Text tone="error" accessibilityRole="alert">
            {makeCurrentError}
          </Text>
        ) : null}
        <QueryView
          pending={years.isPending}
          error={years.isError}
          onRetry={() => void years.refetch()}
        >
          {years.data?.length ? (
            <Card padded={false}>
              {years.data.map((year) => (
                <ListItem
                  key={year.id}
                  title={year.label}
                  subtitle={`${formatDate(year.startsOn)} – ${formatDate(year.endsOn)}`}
                  onPress={() => setEditing(year)}
                  right={
                    year.isCurrent ? (
                      <StatusLabel status="approved" label={t('setup.years.current')} />
                    ) : (
                      <Button
                        label={t('setup.years.makeCurrent')}
                        variant="ghost"
                        loading={makeCurrent.isPending && makeCurrent.variables === year.id}
                        onPress={() => void onMakeCurrent(year)}
                      />
                    )
                  }
                />
              ))}
            </Card>
          ) : (
            <EmptyState icon={CalendarDays} message={t('setup.years.empty')} />
          )}
        </QueryView>
        {(years.data?.length ?? 0) > 1 ? <CopySetupCard years={years.data ?? []} /> : null}
      </View>
    </PageBody>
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
    <EditorCard
      title={t(year ? 'setup.years.edit' : 'setup.years.add')}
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
      <View className="gap-4 tablet:flex-row">
        <FormDateField control={control} name="startsOn" label={t('setup.years.startsOn')} />
        <FormDateField control={control} name="endsOn" label={t('setup.years.endsOn')} />
      </View>
    </EditorCard>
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
