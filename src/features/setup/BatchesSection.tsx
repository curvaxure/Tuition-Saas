import { zodResolver } from '@hookform/resolvers/zod';
import { Users } from 'lucide-react-native';
import { useState } from 'react';
import { useForm } from 'react-hook-form';
import { useTranslation } from 'react-i18next';
import { View } from 'react-native';
import type { z } from 'zod';

import { ListSearch } from '@/components/listSearch';
import {
  Button,
  Card,
  DateField,
  EmptyState,
  ListItem,
  Select,
  Text,
  useToast,
} from '@/components/ui';
import { formatDate } from '@/lib/dates';
import { matchesText } from '@/lib/search';
import type { AcademicYear } from '@/services/api';
import { SHIFTS, type Batch } from '@/services/setupApi';

import {
  FormCheckbox,
  FormDateField,
  FormSelect,
  FormTextField,
  useSaveError,
} from '@/components/formFields';
import { EditorCard, QueryView, SectionHeader } from '@/components/editor';
import {
  useBatches,
  useCatalog,
  useClasses,
  useClassStarts,
  useSaveBatch,
  useSaveClassStart,
} from './queries';
import { batchSchema, type BatchForm } from './schema';

/**
 * Batches of one branch in the year shown: class + board + medium +
 * shift, told apart by name. Board and medium are separate choices, so
 * any board goes with any medium.
 */
export function BatchesSection({
  branchId,
  year,
  canEdit,
}: {
  branchId: string;
  year: AcademicYear;
  canEdit: boolean;
}) {
  const { t } = useTranslation();
  const batches = useBatches(branchId, year.id);
  const classStarts = useClassStarts(branchId, year.id);
  const classStart = (id: string) =>
    classStarts.data?.find((row) => row.classId === id)?.startsOn ?? null;
  const startOf = (batch: Batch) => batch.startsOn ?? classStart(batch.classId) ?? year.startsOn;
  const [editing, setEditing] = useState<Batch | 'new' | null>(null);
  const [query, setQuery] = useState('');
  const [classId, setClassId] = useState('all');
  const all = batches.data ?? [];
  const classes = [...new Map(all.map((b) => [b.classId, b.className] as const))];
  const shown = all.filter(
    (batch) =>
      (classId === 'all' || batch.classId === classId) &&
      matchesText(query, [batch.name, batch.className, batch.boardName, batch.mediumName]),
  );

  return (
    <View className="gap-3">
      <SectionHeader
        title={t('setup.batches.title')}
        actionLabel={editing || !canEdit ? undefined : t('setup.batches.add')}
        onAction={() => setEditing('new')}
      />
      {editing ? (
        <BatchEditor
          key={editing === 'new' ? 'new' : editing.id}
          branchId={branchId}
          year={year}
          batch={editing === 'new' ? null : editing}
          onDone={() => setEditing(null)}
        />
      ) : null}
      {all.length > 1 ? (
        <View className="gap-2">
          <ListSearch value={query} onChangeText={setQuery} hint={t('setup.batches.searchHint')} />
          <View className="items-start">
            <Select
              label={t('setup.batches.class')}
              value={classId}
              onChange={setClassId}
              options={[
                { value: 'all', label: t('setup.batches.allClasses') },
                ...classes.map(([id, name]) => ({ value: id, label: name })),
              ]}
            />
          </View>
        </View>
      ) : null}
      <QueryView
        pending={batches.isPending}
        error={batches.isError}
        onRetry={() => void batches.refetch()}
      >
        {shown.length ? (
          <Card padded={false}>
            {shown.map((batch) => (
              <ListItem
                key={batch.id}
                icon={Users}
                title={batch.name}
                subtitle={[
                  t('setup.batches.summary', {
                    class: batch.className,
                    board: batch.boardName,
                    medium: batch.mediumName,
                    shift: t(`setup.batches.${batch.shift}`),
                  }),
                  t('setup.batches.subjectCount', { count: batch.subjectIds.length }),
                  startOf(batch) === year.startsOn
                    ? null
                    : t('setup.batches.startsDate', { date: formatDate(startOf(batch)) }),
                  batch.isActive ? null : t('setup.inactive'),
                ]
                  .filter(Boolean)
                  .join(' · ')}
                onPress={canEdit ? () => setEditing(batch) : undefined}
              />
            ))}
          </Card>
        ) : (
          <EmptyState
            icon={Users}
            message={t(all.length ? 'common.noMatch' : 'setup.batches.empty')}
          />
        )}
      </QueryView>
      {classes.length ? (
        <ClassStarts
          branchId={branchId}
          year={year}
          classes={classes}
          startOf={(id) => classStart(id)}
          canEdit={canEdit}
        />
      ) : null}
    </View>
  );
}

/** Per class: the day it starts this year (empty: with the year). */
function ClassStarts({
  branchId,
  year,
  classes,
  startOf,
  canEdit,
}: {
  branchId: string;
  year: AcademicYear;
  classes: readonly (readonly [string, string])[];
  startOf: (classId: string) => string | null;
  canEdit: boolean;
}) {
  const { t } = useTranslation();
  const toast = useToast();
  const save = useSaveClassStart(branchId, year.id);
  const saveError = useSaveError(save.error);
  const [editing, setEditing] = useState<string | null>(null);
  const [date, setDate] = useState('');
  const store = (classId: string, startsOn: string | null) =>
    save.mutate(
      { classId, startsOn },
      {
        onSuccess: () => {
          toast.show(t('setup.saved'));
          setEditing(null);
        },
      },
    );

  return (
    <View className="gap-2">
      <Text variant="bodyStrong">{t('setup.batches.classStarts')}</Text>
      <Text variant="small" tone="secondary">
        {t('setup.batches.classStartsHint')}
      </Text>
      <Card padded={false}>
        {classes.map(([id, name]) => {
          const start = startOf(id);
          return editing === id ? (
            <View key={id} className="gap-3 p-4">
              <DateField
                label={t('setup.batches.classStartLabel', { class: name })}
                value={date}
                onChange={setDate}
                min={year.startsOn}
                max={year.endsOn}
              />
              {saveError ? (
                <Text tone="error" accessibilityRole="alert">
                  {saveError}
                </Text>
              ) : null}
              <View className="flex-row flex-wrap gap-2">
                <Button
                  label={t('setup.save')}
                  loading={save.isPending}
                  disabled={!date}
                  onPress={() => store(id, date)}
                />
                <Button
                  label={t('setup.batches.useYearStart')}
                  variant="secondary"
                  onPress={() => store(id, null)}
                />
                <Button
                  label={t('setup.cancel')}
                  variant="ghost"
                  onPress={() => setEditing(null)}
                />
              </View>
            </View>
          ) : (
            <ListItem
              key={id}
              title={name}
              subtitle={
                start
                  ? t('setup.batches.startsDate', { date: formatDate(start) })
                  : t('setup.batches.withYear', { date: formatDate(year.startsOn) })
              }
              onPress={
                canEdit
                  ? () => {
                      setDate(start ?? '');
                      setEditing(id);
                    }
                  : undefined
              }
            />
          );
        })}
      </Card>
    </View>
  );
}

function BatchEditor({
  branchId,
  year,
  batch,
  onDone,
}: {
  branchId: string;
  year: AcademicYear;
  batch: Batch | null;
  onDone: () => void;
}) {
  const { t } = useTranslation();
  const toast = useToast();
  const save = useSaveBatch(branchId, year.id);
  const saveError = useSaveError(save.error);
  const classes = useClasses([branchId]);
  const boards = useCatalog('boards');
  const mediums = useCatalog('mediums');
  // Inactive choices are hidden, except the one this batch already uses.
  const choices = <T extends { id: string; name: string; isActive: boolean }>(
    rows: readonly T[] | undefined,
    current: string | undefined,
  ) =>
    (rows ?? [])
      .filter((row) => row.isActive || row.id === current)
      .map((row) => ({ value: row.id, label: row.name }));

  const { control, handleSubmit } = useForm<BatchForm, unknown, z.output<typeof batchSchema>>({
    resolver: zodResolver(batchSchema),
    defaultValues: {
      name: batch?.name ?? '',
      classId: batch?.classId ?? '',
      boardId: batch?.boardId ?? '',
      mediumId: batch?.mediumId ?? '',
      shift: batch?.shift ?? 'morning',
      isActive: batch?.isActive ?? true,
      startsOn: batch?.startsOn ?? '',
    },
  });

  const onSave = handleSubmit(async (values) => {
    try {
      await save.mutateAsync({ id: batch?.id ?? null, input: values });
    } catch {
      return;
    }
    toast.show(t('setup.saved'));
    onDone();
  });

  const classOptions = choices(classes.data, batch?.classId);
  const ready = classOptions.length > 0 && (boards.data?.length ?? 0) > 0;

  return (
    <EditorCard
      title={t(batch ? 'setup.batches.edit' : 'setup.batches.add')}
      onSave={() => void onSave()}
      onCancel={onDone}
      saving={save.isPending}
      errorMessage={saveError}
    >
      {!ready && !classes.isPending && !boards.isPending ? (
        <Text tone="secondary">{t('setup.batches.needSetup')}</Text>
      ) : null}
      <FormTextField
        control={control}
        name="name"
        label={t('setup.batches.name')}
        hint={t('setup.batches.nameHint')}
      />
      <View className="gap-4 tablet:flex-row">
        <View className="flex-1">
          <FormSelect
            control={control}
            name="classId"
            label={t('setup.batches.class')}
            options={classOptions}
          />
        </View>
        <View className="flex-1">
          <FormSelect
            control={control}
            name="shift"
            label={t('setup.batches.shift')}
            options={SHIFTS.map((shift) => ({ value: shift, label: t(`setup.batches.${shift}`) }))}
          />
        </View>
      </View>
      <View className="gap-4 tablet:flex-row">
        <View className="flex-1">
          <FormSelect
            control={control}
            name="boardId"
            label={t('setup.batches.board')}
            options={choices(boards.data, batch?.boardId)}
          />
        </View>
        <View className="flex-1">
          <FormSelect
            control={control}
            name="mediumId"
            label={t('setup.batches.medium')}
            options={choices(mediums.data, batch?.mediumId)}
          />
        </View>
      </View>
      <FormDateField
        control={control}
        name="startsOn"
        label={t('setup.batches.startsOn')}
        hint={t('setup.batches.startsOnHint')}
        min={year.startsOn}
        max={year.endsOn}
      />
      {batch ? <FormCheckbox control={control} name="isActive" label={t('setup.active')} /> : null}
    </EditorCard>
  );
}
