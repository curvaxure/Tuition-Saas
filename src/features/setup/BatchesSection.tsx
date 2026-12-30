import { zodResolver } from '@hookform/resolvers/zod';
import { Users } from 'lucide-react-native';
import { useState, type ReactNode } from 'react';
import { useForm } from 'react-hook-form';
import { useTranslation } from 'react-i18next';
import { View } from 'react-native';
import type { z } from 'zod';

import { Button, Card, DateField, ListItem, Text, useToast } from '@/components/ui';
import { formatDate } from '@/lib/dates';
import type { AcademicYear } from '@/services/api';
import { SHIFTS, type Batch } from '@/services/setupApi';

import {
  FormCheckbox,
  FormDateField,
  FormSelect,
  FormTextField,
  useSaveError,
} from '@/components/formFields';
import { useSetupRights } from './rights';
import { ManageChildren, ManageForm, ManagePage } from './manage';
import {
  useBatches,
  useCatalog,
  useClasses,
  useClassStarts,
  useSaveBatch,
  useSaveClassStart,
  useSubjects,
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
  nav,
}: {
  branchId: string;
  year: AcademicYear;
  canEdit: boolean;
  nav?: ReactNode;
}) {
  const { t } = useTranslation();
  const batches = useBatches(branchId, year.id);
  const subjects = useSubjects([branchId]);
  const save = useSaveBatch(branchId, year.id);
  const classStarts = useClassStarts(branchId, year.id);
  const classStart = (id: string) =>
    classStarts.data?.find((row) => row.classId === id)?.startsOn ?? null;
  const startOf = (batch: Batch) => batch.startsOn ?? classStart(batch.classId) ?? year.startsOn;
  const all = batches.data ?? [];
  const byId = new Map(all.map((batch) => [batch.id, batch]));
  const subjectName = new Map((subjects.data ?? []).map((row) => [row.id, row.name]));
  const classes = [...new Map(all.map((b) => [b.classId, b.className] as const))];
  const shift = (batch: Batch) => t(`setup.batches.${batch.shift}`);
  const status = (batch: Batch) => t(batch.isActive ? 'setup.active' : 'setup.inactive');
  const subjectCount = (batch: Batch) =>
    t('setup.batches.subjectCount', { count: batch.subjectIds.length });

  return (
    <ManagePage
      nav={nav}
      icon={Users}
      iconTone="y"
      canEdit={canEdit}
      labels={{
        add: t('setup.batches.add'),
        search: t('setup.batches.search'),
        count: t('setup.batches.count', { count: all.length }),
        name: t('setup.batches.name'),
        pickTitle: t('setup.batches.pickTitle'),
        pickBody: t('setup.batches.pickBody'),
        empty: t('setup.batches.empty'),
        noMatch: t('setup.batches.noMatch'),
      }}
      columns={[t('setup.batches.class'), t('setup.batches.shift'), t('setup.subjects.title')]}
      rows={all.map((batch) => ({
        key: batch.id,
        title: batch.name,
        subtitle: [
          t('setup.batches.summary', {
            class: batch.className,
            board: batch.boardName,
            medium: batch.mediumName,
            shift: shift(batch),
          }),
          subjectCount(batch),
          startOf(batch) === year.startsOn
            ? null
            : t('setup.batches.startsDate', { date: formatDate(startOf(batch)) }),
          batch.isActive ? null : t('setup.inactive'),
        ]
          .filter(Boolean)
          .join(' · '),
        cells: [batch.className, shift(batch), subjectCount(batch)],
      }))}
      pending={batches.isPending}
      error={batches.isError}
      onRetry={() => void batches.refetch()}
      detail={(key) => {
        const batch = byId.get(key);
        if (!batch) return null;
        return {
          title: batch.name,
          subtitle: `${batch.className} · ${shift(batch)}`,
          fields: [
            { label: t('setup.batches.name'), value: batch.name },
            { label: t('setup.batches.class'), value: batch.className },
            { label: t('setup.batches.board'), value: batch.boardName },
            { label: t('setup.batches.medium'), value: batch.mediumName },
            { label: t('setup.batches.shift'), value: shift(batch) },
            { label: t('setup.batches.starts'), value: formatDate(startOf(batch)) },
            { label: t('setup.manage.status'), value: status(batch) },
          ],
          extra: (
            <ManageChildren
              label={t('setup.batches.subjectsIn')}
              items={batch.subjectIds.map((id) => subjectName.get(id) ?? '').filter(Boolean)}
              emptyText={t('setup.batches.noSubjects')}
            />
          ),
        };
      }}
      form={(key, done) => (
        <BatchEditor
          key={key ?? 'new'}
          branchId={branchId}
          year={year}
          batch={key ? (byId.get(key) ?? null) : null}
          onDone={done}
        />
      )}
      danger={(key) => {
        const batch = byId.get(key);
        if (!batch?.isActive) return null;
        return {
          label: t('setup.manage.makeInactive'),
          confirmTitle: t('setup.manage.makeInactiveTitle', { name: batch.name }),
          body: t('setup.manage.makeInactiveBody'),
          confirmLabel: t('setup.manage.makeInactive'),
          run: async () => {
            await save.mutateAsync({
              id: batch.id,
              input: {
                name: batch.name,
                classId: batch.classId,
                boardId: batch.boardId,
                mediumId: batch.mediumId,
                shift: batch.shift,
                isActive: false,
                startsOn: batch.startsOn,
              },
            });
          },
        };
      }}
      footer={
        classes.length ? (
          <ClassStarts
            branchId={branchId}
            year={year}
            classes={classes}
            startOf={(id) => classStart(id)}
            canEdit={canEdit}
          />
        ) : null
      }
    />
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
  // Making inactive needs the Full level (office staff levels, M5).
  const { full: canDeactivate } = useSetupRights();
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
    <ManageForm
      title={t(batch ? 'setup.batches.edit' : 'setup.batches.add')}
      saveLabel={t(batch ? 'setup.manage.saveChanges' : 'setup.batches.add')}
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
      <View className="gap-3.5">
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
      <View className="gap-3.5">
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
      {batch && canDeactivate ? (
        <FormCheckbox control={control} name="isActive" label={t('setup.active')} />
      ) : null}
    </ManageForm>
  );
}
