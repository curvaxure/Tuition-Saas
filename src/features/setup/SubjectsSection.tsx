import { zodResolver } from '@hookform/resolvers/zod';
import { BookOpen } from 'lucide-react-native';
import type { ReactNode } from 'react';
import { useForm, useWatch } from 'react-hook-form';
import { useTranslation } from 'react-i18next';
import { View } from 'react-native';
import type { z } from 'zod';

import { Text, useToast } from '@/components/ui';
import { todayIst } from '@/lib/dates';
import type { AcademicYear, Branch } from '@/services/api';
import type { Batch, SubjectRow } from '@/services/setupApi';

import { FormCheckbox, FormPickList, FormTextField, useSaveError } from '@/components/formFields';
import { useSetupRights } from './rights';
import { groupByName, type NameGroup } from './grouping';
import { ManageChildren, ManageForm, ManagePage } from './manage';
import { useApplySubject, useBatches, useSubjects } from './queries';
import { subjectSchema, type SubjectForm } from './schema';

interface SubjectsSectionProps {
  branches: readonly Branch[];
  branchId: string | null;
  multiBranch: boolean;
  year: AcademicYear | undefined;
  /** Batch links can be changed (not a past year, unless SuperAdmin). */
  canEditBatches: boolean;
  nav?: ReactNode;
  notice?: ReactNode;
  canEdit?: boolean;
}

/**
 * Subjects; the same name in several branches is changed together. With
 * one branch, the form also sets which of its batches study the subject
 * in the year shown.
 */
export function SubjectsSection({
  branches,
  branchId,
  multiBranch,
  year,
  canEditBatches,
  nav,
  notice,
  canEdit = true,
}: SubjectsSectionProps) {
  const { t } = useTranslation();
  const subjects = useSubjects(multiBranch ? 'all' : branches.map((branch) => branch.id));
  const batches = useBatches(branchId, year?.id);
  const apply = useApplySubject();
  const branchName = new Map(branches.map((branch) => [branch.id, branch.name]));
  const shown = (subjects.data ?? []).filter((row) => !branchId || row.branchId === branchId);
  const groups = groupByName(shown);
  const byKey = new Map(groups.map((group) => [group.key, group]));
  const batchesOf = (group: NameGroup<SubjectRow>) =>
    (batches.data ?? []).filter((batch) =>
      group.rows.some((row) => batch.subjectIds.includes(row.id)),
    );
  // A subject that active batches of a year still running study cannot be
  // made inactive (the database refuses too, hint subject_in_use).
  const yearRunning = year !== undefined && year.endsOn >= todayIst();
  const usedBy = (group: NameGroup<SubjectRow>) =>
    group.isActive && yearRunning
      ? batchesOf(group)
          .filter((batch) => batch.isActive)
          .map((batch) => batch.name)
      : [];
  const inUseText = (group: NameGroup<SubjectRow>) => {
    const names = usedBy(group);
    return names.length
      ? t('setup.subjects.inUse', { count: names.length, batches: names.join(', ') })
      : undefined;
  };
  const inBranches = (group: NameGroup<SubjectRow>) =>
    group.branchIds.map((id) => branchName.get(id) ?? '').join(', ');
  const status = (group: NameGroup<SubjectRow>) =>
    t(group.isActive ? 'setup.active' : 'setup.inactive');
  const countLine = (group: NameGroup<SubjectRow>) =>
    branchId && batches.data
      ? t('setup.subjects.batchCount', { count: batchesOf(group).length })
      : null;

  return (
    <ManagePage
      nav={nav}
      notice={notice}
      icon={BookOpen}
      iconTone="b"
      canEdit={canEdit}
      labels={{
        add: t('setup.subjects.add'),
        search: t('setup.subjects.search'),
        count: t('setup.subjects.count', { count: groups.length }),
        name: t('setup.subjects.name'),
        pickTitle: t('setup.subjects.pickTitle'),
        pickBody: t('setup.subjects.pickBody'),
        empty: t('setup.subjects.empty'),
        noMatch: t('setup.subjects.noMatch'),
      }}
      columns={[
        multiBranch ? t('setup.manage.branches') : t('setup.subjects.batchesHead'),
        t('setup.manage.status'),
      ]}
      rows={groups.map((group) => ({
        key: group.key,
        title: group.name,
        subtitle: [
          multiBranch ? t('setup.classes.inBranches', { branches: inBranches(group) }) : null,
          countLine(group),
          group.isActive ? null : t('setup.inactive'),
        ]
          .filter(Boolean)
          .join(' · '),
        cells: [multiBranch ? inBranches(group) : (countLine(group) ?? ''), status(group)],
      }))}
      pending={subjects.isPending}
      error={subjects.isError}
      onRetry={() => void subjects.refetch()}
      detail={(key) => {
        const group = byKey.get(key);
        if (!group) return null;
        const studied = batchesOf(group).map((batch) => batch.name);
        return {
          title: group.name,
          subtitle: countLine(group) ?? status(group),
          fields: [
            { label: t('setup.subjects.name'), value: group.name },
            { label: t('setup.manage.status'), value: status(group) },
            ...(multiBranch
              ? [{ label: t('setup.manage.branches'), value: inBranches(group) }]
              : []),
          ],
          extra:
            branchId && year ? (
              <ManageChildren
                label={t('setup.subjects.batches', { year: year.label })}
                items={studied}
                emptyText={t('setup.subjects.noBatches')}
              />
            ) : undefined,
          lock: inUseText(group),
        };
      }}
      form={(key, done) => {
        const group = key ? (byKey.get(key) ?? null) : null;
        return (
          <SubjectEditor
            key={key ?? 'new'}
            group={group}
            branches={branches}
            workingBranchId={branchId}
            multiBranch={multiBranch}
            year={year}
            batches={canEditBatches ? (batches.data ?? []) : []}
            inUseText={group ? inUseText(group) : undefined}
            onDone={done}
          />
        );
      }}
      danger={(key) => {
        const group = byKey.get(key);
        if (!group?.isActive || usedBy(group).length > 0) return null;
        return {
          label: t('setup.manage.makeInactive'),
          confirmTitle: t('setup.manage.makeInactiveTitle', { name: group.name }),
          body: t('setup.manage.makeInactiveBody'),
          confirmLabel: t('setup.manage.makeInactive'),
          run: async () => {
            await apply.mutateAsync({
              originalName: group.name,
              name: group.name,
              isActive: false,
              branchIds: group.branchIds,
            });
          },
        };
      }}
    />
  );
}

function SubjectEditor({
  group,
  branches,
  workingBranchId,
  multiBranch,
  year,
  batches,
  inUseText,
  onDone,
}: {
  group: NameGroup<SubjectRow> | null;
  branches: readonly Branch[];
  workingBranchId: string | null;
  multiBranch: boolean;
  year: AcademicYear | undefined;
  batches: readonly Batch[];
  /** Set when active batches study it: then it cannot be made inactive. */
  inUseText?: string;
  onDone: () => void;
}) {
  const { t } = useTranslation();
  // Making inactive needs the Full level (office staff levels, M5).
  const { full: canDeactivate } = useSetupRights();
  const toast = useToast();
  const apply = useApplySubject();
  const saveError = useSaveError(apply.error);
  const rowInBranch = group?.rows.find((row) => row.branchId === workingBranchId);
  const { control, handleSubmit } = useForm<SubjectForm, unknown, z.output<typeof subjectSchema>>({
    resolver: zodResolver(subjectSchema),
    defaultValues: {
      name: group?.name ?? '',
      isActive: group?.isActive ?? true,
      branchIds:
        group?.branchIds ??
        (workingBranchId ? [workingBranchId] : branches.map((branch) => branch.id)),
      batchIds: rowInBranch
        ? batches.filter((batch) => batch.subjectIds.includes(rowInBranch.id)).map((b) => b.id)
        : [],
    },
  });
  const branchIds = useWatch({ control, name: 'branchIds' });
  // Batches are chosen only when the change is for the one branch shown,
  // so another branch's links are never replaced by mistake.
  const pickBatches =
    workingBranchId !== null &&
    year !== undefined &&
    batches.length > 0 &&
    branchIds.length === 1 &&
    branchIds[0] === workingBranchId;

  const onSave = handleSubmit(async (values) => {
    try {
      await apply.mutateAsync({
        originalName: group?.name ?? null,
        name: values.name,
        isActive: values.isActive,
        branchIds: values.branchIds,
        ...(pickBatches ? { yearId: year.id, batchIds: values.batchIds } : {}),
      });
    } catch {
      return;
    }
    toast.show(t('setup.saved'));
    onDone();
  });

  return (
    <ManageForm
      title={t(group ? 'setup.subjects.edit' : 'setup.subjects.add')}
      saveLabel={t(group ? 'setup.manage.saveChanges' : 'setup.subjects.add')}
      onSave={() => void onSave()}
      onCancel={onDone}
      saving={apply.isPending}
      errorMessage={saveError}
    >
      <FormTextField control={control} name="name" label={t('setup.subjects.name')} />
      {group && canDeactivate && !inUseText ? (
        <FormCheckbox control={control} name="isActive" label={t('setup.active')} />
      ) : null}
      {group && canDeactivate && inUseText ? (
        <Text variant="small" tone="muted">
          {inUseText}
        </Text>
      ) : null}
      {multiBranch ? (
        <View className="gap-1">
          <FormPickList
            control={control}
            name="branchIds"
            label={t('setup.applyTo')}
            allLabel={t('setup.allBranches')}
            options={branches.map((branch) => ({ value: branch.id, label: branch.name }))}
          />
          <Text variant="caption" tone="muted">
            {t('setup.subjects.applyHint')}
          </Text>
        </View>
      ) : null}
      {pickBatches ? (
        <FormPickList
          control={control}
          name="batchIds"
          label={t('setup.subjects.batches', { year: year.label })}
          allLabel={t('setup.subjects.allBatches')}
          groupLabel={(name) => t('setup.holidays.classGroup', { class: name })}
          options={batches.map((batch) => ({
            value: batch.id,
            label: batch.name,
            group: batch.className,
          }))}
        />
      ) : multiBranch ? (
        <Text variant="caption" tone="muted">
          {t('setup.subjects.batchesNeedOneBranch')}
        </Text>
      ) : null}
    </ManageForm>
  );
}
