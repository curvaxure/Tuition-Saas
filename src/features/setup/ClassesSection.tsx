import { zodResolver } from '@hookform/resolvers/zod';
import { Layers } from 'lucide-react-native';
import { useState } from 'react';
import { useForm } from 'react-hook-form';
import { useTranslation } from 'react-i18next';
import { View } from 'react-native';
import type { z } from 'zod';

import { Card, EmptyState, ListItem, Text, useToast } from '@/components/ui';
import type { Branch } from '@/services/api';
import type { ClassRow } from '@/services/setupApi';

import { FormCheckbox, FormPickList, FormTextField, useSaveError } from '@/components/formFields';
import { groupByName, type NameGroup } from './grouping';
import { EditorCard, QueryView, SectionHeader } from '@/components/editor';
import { useApplyClass, useClasses } from './queries';
import { classSchema, type ClassForm } from './schema';

interface ClassesSectionProps {
  /** Branches this person may change (an Admin: their own). */
  branches: readonly Branch[];
  /** Branch picked in the top bar; null = all branches (SuperAdmin). */
  branchId: string | null;
  /** SuperAdmin: may tick several branches. */
  multiBranch: boolean;
}

/** Classes; the same name in several branches is changed together. */
export function ClassesSection({ branches, branchId, multiBranch }: ClassesSectionProps) {
  const { t } = useTranslation();
  const classes = useClasses(multiBranch ? 'all' : branches.map((branch) => branch.id));
  const [editing, setEditing] = useState<NameGroup<ClassRow> | 'new' | null>(null);
  const branchName = new Map(branches.map((branch) => [branch.id, branch.name]));
  const shown = (classes.data ?? []).filter((row) => !branchId || row.branchId === branchId);
  const groups = groupByName(shown);

  return (
    <View className="gap-3">
      <SectionHeader
        title={t('setup.classes.title')}
        actionLabel={editing ? undefined : t('setup.classes.add')}
        onAction={() => setEditing('new')}
      />
      {editing ? (
        <ClassEditor
          key={editing === 'new' ? 'new' : editing.key}
          group={editing === 'new' ? null : editing}
          branches={branches}
          defaultBranchIds={branchId ? [branchId] : branches.map((branch) => branch.id)}
          multiBranch={multiBranch}
          onDone={() => setEditing(null)}
        />
      ) : null}
      <QueryView
        pending={classes.isPending}
        error={classes.isError}
        onRetry={() => void classes.refetch()}
      >
        {groups.length ? (
          <Card padded={false}>
            {groups.map((group) => (
              <ListItem
                key={group.key}
                icon={Layers}
                title={group.name}
                subtitle={[
                  multiBranch
                    ? t('setup.classes.inBranches', {
                        branches: group.branchIds.map((id) => branchName.get(id) ?? '').join(', '),
                      })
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
          <EmptyState icon={Layers} message={t('setup.classes.empty')} />
        )}
      </QueryView>
    </View>
  );
}

function ClassEditor({
  group,
  branches,
  defaultBranchIds,
  multiBranch,
  onDone,
}: {
  group: NameGroup<ClassRow> | null;
  branches: readonly Branch[];
  defaultBranchIds: string[];
  multiBranch: boolean;
  onDone: () => void;
}) {
  const { t } = useTranslation();
  const toast = useToast();
  const apply = useApplyClass();
  const saveError = useSaveError(apply.error);
  const { control, handleSubmit } = useForm<ClassForm, unknown, z.output<typeof classSchema>>({
    resolver: zodResolver(classSchema),
    defaultValues: {
      name: group?.name ?? '',
      sortOrder: String(group?.rows[0]?.sortOrder ?? 0),
      isActive: group?.isActive ?? true,
      branchIds: group?.branchIds ?? defaultBranchIds,
    },
  });

  const onSave = handleSubmit(async (values) => {
    try {
      await apply.mutateAsync({ originalName: group?.name ?? null, ...values });
    } catch {
      return;
    }
    toast.show(t('setup.saved'));
    onDone();
  });

  return (
    <EditorCard
      title={t(group ? 'setup.classes.edit' : 'setup.classes.add')}
      onSave={() => void onSave()}
      onCancel={onDone}
      saving={apply.isPending}
      errorMessage={saveError}
    >
      <FormTextField
        control={control}
        name="name"
        label={t('setup.classes.name')}
        hint={t('setup.classes.nameHint')}
      />
      <FormTextField
        control={control}
        name="sortOrder"
        label={t('setup.classes.sortOrder')}
        hint={t('setup.classes.sortOrderHint')}
        keyboardType="number-pad"
        maxLength={4}
      />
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
            {t('setup.classes.applyHint')}
          </Text>
        </View>
      ) : null}
    </EditorCard>
  );
}
