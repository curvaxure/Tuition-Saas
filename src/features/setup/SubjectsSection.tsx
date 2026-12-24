import { zodResolver } from '@hookform/resolvers/zod';
import { BookOpen } from 'lucide-react-native';
import { useState } from 'react';
import { useForm, useWatch } from 'react-hook-form';
import { useTranslation } from 'react-i18next';
import { View } from 'react-native';
import type { z } from 'zod';

import { ListSearch } from '@/components/listSearch';
import { Card, EmptyState, ListItem, Text, useToast } from '@/components/ui';
import { matchesText } from '@/lib/search';
import type { AcademicYear, Branch } from '@/services/api';
import type { Batch, SubjectRow } from '@/services/setupApi';

import { FormCheckbox, FormPickList, FormTextField, useSaveError } from '@/components/formFields';
import { groupByName, type NameGroup } from './grouping';
import { EditorCard, QueryView, SectionHeader } from '@/components/editor';
import { useApplySubject, useBatches, useSubjects } from './queries';
import { subjectSchema, type SubjectForm } from './schema';

interface SubjectsSectionProps {
  branches: readonly Branch[];
  branchId: string | null;
  multiBranch: boolean;
  year: AcademicYear | undefined;
  /** Batch links can be changed (not a past year, unless SuperAdmin). */
  canEditBatches: boolean;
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
}: SubjectsSectionProps) {
  const { t } = useTranslation();
  const subjects = useSubjects(multiBranch ? 'all' : branches.map((branch) => branch.id));
  const batches = useBatches(branchId, year?.id);
  const [editing, setEditing] = useState<NameGroup<SubjectRow> | 'new' | null>(null);
  const branchName = new Map(branches.map((branch) => [branch.id, branch.name]));
  const shown = (subjects.data ?? []).filter((row) => !branchId || row.branchId === branchId);
  const [query, setQuery] = useState('');
  const groups = groupByName(shown);
  const matching = groups.filter((group) => matchesText(query, [group.name]));
  const batchCount = (group: NameGroup<SubjectRow>) =>
    (batches.data ?? []).filter((batch) =>
      group.rows.some((row) => batch.subjectIds.includes(row.id)),
    ).length;

  return (
    <View className="gap-3">
      <SectionHeader
        title={t('setup.subjects.title')}
        actionLabel={editing ? undefined : t('setup.subjects.add')}
        onAction={() => setEditing('new')}
      />
      {editing ? (
        <SubjectEditor
          key={editing === 'new' ? 'new' : editing.key}
          group={editing === 'new' ? null : editing}
          branches={branches}
          workingBranchId={branchId}
          multiBranch={multiBranch}
          year={year}
          batches={canEditBatches ? (batches.data ?? []) : []}
          onDone={() => setEditing(null)}
        />
      ) : null}
      {groups.length > 1 ? (
        <ListSearch value={query} onChangeText={setQuery} hint={t('setup.subjects.searchHint')} />
      ) : null}
      <QueryView
        pending={subjects.isPending}
        error={subjects.isError}
        onRetry={() => void subjects.refetch()}
      >
        {matching.length ? (
          <Card padded={false}>
            {matching.map((group) => (
              <ListItem
                key={group.key}
                icon={BookOpen}
                title={group.name}
                subtitle={[
                  multiBranch
                    ? t('setup.classes.inBranches', {
                        branches: group.branchIds.map((id) => branchName.get(id) ?? '').join(', '),
                      })
                    : null,
                  branchId && batches.data
                    ? t('setup.subjects.batchCount', { count: batchCount(group) })
                    : null,
                  group.isActive ? null : t('setup.inactive'),
                ]
                  .filter(Boolean)
                  .join(' · ')}
                onPress={() => setEditing(group)}
              />
            ))}
          </Card>
        ) : (
          <EmptyState
            icon={BookOpen}
            message={t(groups.length ? 'common.noMatch' : 'setup.subjects.empty')}
          />
        )}
      </QueryView>
    </View>
  );
}

function SubjectEditor({
  group,
  branches,
  workingBranchId,
  multiBranch,
  year,
  batches,
  onDone,
}: {
  group: NameGroup<SubjectRow> | null;
  branches: readonly Branch[];
  workingBranchId: string | null;
  multiBranch: boolean;
  year: AcademicYear | undefined;
  batches: readonly Batch[];
  onDone: () => void;
}) {
  const { t } = useTranslation();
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
    <EditorCard
      title={t(group ? 'setup.subjects.edit' : 'setup.subjects.add')}
      onSave={() => void onSave()}
      onCancel={onDone}
      saving={apply.isPending}
      errorMessage={saveError}
    >
      <FormTextField control={control} name="name" label={t('setup.subjects.name')} />
      {group ? <FormCheckbox control={control} name="isActive" label={t('setup.active')} /> : null}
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
    </EditorCard>
  );
}
