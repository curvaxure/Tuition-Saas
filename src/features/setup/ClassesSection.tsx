import { zodResolver } from '@hookform/resolvers/zod';
import { Layers } from 'lucide-react-native';
import type { ReactNode } from 'react';
import { useForm } from 'react-hook-form';
import { useTranslation } from 'react-i18next';
import { View } from 'react-native';
import type { z } from 'zod';

import { Text, useToast } from '@/components/ui';
import type { Branch } from '@/services/api';
import type { ClassRow } from '@/services/setupApi';

import { FormCheckbox, FormPickList, FormTextField, useSaveError } from '@/components/formFields';
import { useSetupRights } from './rights';
import { groupByName, type NameGroup } from './grouping';
import { ManageForm, ManagePage } from './manage';
import { useApplyClass, useClasses } from './queries';
import { classSchema, type ClassForm } from './schema';

interface ClassesSectionProps {
  /** Branches this person may change (an Admin: their own). */
  branches: readonly Branch[];
  /** Branch picked in the top bar; null = all branches (SuperAdmin). */
  branchId: string | null;
  /** SuperAdmin: may tick several branches. */
  multiBranch: boolean;
  /** Section chips shown above the list. */
  nav?: ReactNode;
  canEdit?: boolean;
}

/** Classes; the same name in several branches is changed together. */
export function ClassesSection({
  branches,
  branchId,
  multiBranch,
  nav,
  canEdit = true,
}: ClassesSectionProps) {
  const { t } = useTranslation();
  const classes = useClasses(multiBranch ? 'all' : branches.map((branch) => branch.id));
  const apply = useApplyClass();
  const branchName = new Map(branches.map((branch) => [branch.id, branch.name]));
  const shown = (classes.data ?? []).filter((row) => !branchId || row.branchId === branchId);
  const groups = groupByName(shown);
  const byKey = new Map(groups.map((group) => [group.key, group]));
  const inBranches = (group: NameGroup<ClassRow>) =>
    group.branchIds.map((id) => branchName.get(id) ?? '').join(', ');
  const status = (group: NameGroup<ClassRow>) =>
    t(group.isActive ? 'setup.active' : 'setup.inactive');

  return (
    <ManagePage
      nav={nav}
      icon={Layers}
      iconTone="y"
      canEdit={canEdit}
      labels={{
        add: t('setup.classes.add'),
        search: t('setup.classes.search'),
        count: t('setup.classes.count', { count: groups.length }),
        name: t('setup.classes.name'),
        pickTitle: t('setup.classes.pickTitle'),
        pickBody: t('setup.classes.pickBody'),
        empty: t('setup.classes.empty'),
        noMatch: t('setup.classes.noMatch'),
      }}
      columns={[
        ...(multiBranch ? [t('setup.manage.branches')] : []),
        t('setup.classes.sortOrder'),
        t('setup.manage.status'),
      ]}
      rows={groups.map((group) => ({
        key: group.key,
        title: group.name,
        subtitle: [
          multiBranch ? t('setup.classes.inBranches', { branches: inBranches(group) }) : null,
          group.isActive ? null : t('setup.inactive'),
        ]
          .filter(Boolean)
          .join(' · '),
        cells: [
          ...(multiBranch ? [inBranches(group)] : []),
          String(group.rows[0]?.sortOrder ?? 0),
          status(group),
        ],
      }))}
      pending={classes.isPending}
      error={classes.isError}
      onRetry={() => void classes.refetch()}
      detail={(key) => {
        const group = byKey.get(key);
        if (!group) return null;
        return {
          title: group.name,
          subtitle: multiBranch ? inBranches(group) : status(group),
          fields: [
            { label: t('setup.classes.name'), value: group.name },
            { label: t('setup.classes.sortOrder'), value: String(group.rows[0]?.sortOrder ?? 0) },
            { label: t('setup.manage.status'), value: status(group) },
            ...(multiBranch
              ? [{ label: t('setup.manage.branches'), value: inBranches(group) }]
              : []),
          ],
        };
      }}
      form={(key, done) => {
        const group = key ? (byKey.get(key) ?? null) : null;
        return (
          <ClassEditor
            key={key ?? 'new'}
            group={group}
            branches={branches}
            defaultBranchIds={branchId ? [branchId] : branches.map((branch) => branch.id)}
            multiBranch={multiBranch}
            onDone={done}
          />
        );
      }}
      danger={(key) => {
        const group = byKey.get(key);
        if (!group?.isActive) return null;
        return {
          label: t('setup.manage.makeInactive'),
          confirmTitle: t('setup.manage.makeInactiveTitle', { name: group.name }),
          body: t('setup.manage.makeInactiveBody'),
          confirmLabel: t('setup.manage.makeInactive'),
          run: async () => {
            await apply.mutateAsync({
              originalName: group.name,
              name: group.name,
              sortOrder: group.rows[0]?.sortOrder ?? 0,
              isActive: false,
              branchIds: group.branchIds,
            });
          },
        };
      }}
    />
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
  // Making inactive needs the Full level (office staff levels, M5).
  const { full: canDeactivate } = useSetupRights();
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
    <ManageForm
      title={t(group ? 'setup.classes.edit' : 'setup.classes.add')}
      saveLabel={t(group ? 'setup.manage.saveChanges' : 'setup.classes.add')}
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
      {group && canDeactivate ? (
        <FormCheckbox control={control} name="isActive" label={t('setup.active')} />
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
            {t('setup.classes.applyHint')}
          </Text>
        </View>
      ) : null}
    </ManageForm>
  );
}
