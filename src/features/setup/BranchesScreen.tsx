import { zodResolver } from '@hookform/resolvers/zod';
import { Building2 } from 'lucide-react-native';
import { useState } from 'react';
import { useForm } from 'react-hook-form';
import { useTranslation } from 'react-i18next';
import { View } from 'react-native';
import type { z } from 'zod';

import { Card, EmptyState, ListItem, Text, useToast } from '@/components/ui';
import type { BranchDetail } from '@/services/setupApi';

import { FormCheckbox, FormTextField, useSaveError } from '@/components/formFields';
import { EditorCard, QueryView, SectionHeader, PageBody } from '@/components/editor';
import { BranchLogo } from './BranchLogo';
import { OrgLogo } from './OrgLogo';
import { useBranchDetails, useSaveBranch } from './queries';
import { branchSchema, type BranchForm } from './schema';

/**
 * SuperAdmin: branches and their branding (receipt footer and logo). The code is fixed once a branch exists, because receipt
 * numbers carry it (PUNE/2026-27/0001).
 */
export function BranchesScreen() {
  const { t } = useTranslation();
  const branches = useBranchDetails();
  const [editing, setEditing] = useState<BranchDetail | 'new' | null>(null);

  return (
    <PageBody>
      <View className="gap-3">
        <OrgLogo />
        <SectionHeader
          pageTitle
          title={t('setup.branches.title')}
          actionLabel={editing ? undefined : t('setup.branches.add')}
          onAction={() => setEditing('new')}
        />
        {editing ? (
          <BranchEditor
            key={editing === 'new' ? 'new' : editing.id}
            branch={editing === 'new' ? null : editing}
            onDone={() => setEditing(null)}
          />
        ) : null}
        <QueryView
          pending={branches.isPending}
          error={branches.isError}
          onRetry={() => void branches.refetch()}
        >
          {branches.data?.length ? (
            <Card padded={false}>
              {branches.data.map((branch) => (
                <ListItem
                  key={branch.id}
                  icon={Building2}
                  title={`${branch.name} (${branch.code})`}
                  subtitle={
                    branch.isActive
                      ? (branch.address ?? undefined)
                      : [t('setup.inactive'), branch.address].filter(Boolean).join(' · ')
                  }
                  onPress={() => setEditing(branch)}
                />
              ))}
            </Card>
          ) : (
            <EmptyState icon={Building2} message={t('setup.branches.empty')} />
          )}
        </QueryView>
      </View>
    </PageBody>
  );
}

function BranchEditor({ branch, onDone }: { branch: BranchDetail | null; onDone: () => void }) {
  const { t } = useTranslation();
  const toast = useToast();
  const save = useSaveBranch();
  const saveError = useSaveError(save.error);
  const { control, handleSubmit } = useForm<BranchForm, unknown, z.output<typeof branchSchema>>({
    resolver: zodResolver(branchSchema),
    defaultValues: {
      code: branch?.code ?? '',
      name: branch?.name ?? '',
      address: branch?.address ?? '',
      phone: branch?.phone ?? '',
      receiptFooter: branch?.receiptFooter ?? '',
      isActive: branch?.isActive ?? true,
    },
  });

  const onSave = handleSubmit(async (values) => {
    try {
      await save.mutateAsync({ id: branch?.id ?? null, input: values });
    } catch {
      return;
    }
    toast.show(t('setup.saved'));
    onDone();
  });

  return (
    <EditorCard
      title={branch ? t('setup.branches.edit') : t('setup.branches.add')}
      onSave={() => void onSave()}
      onCancel={onDone}
      saving={save.isPending}
      errorMessage={saveError}
    >
      {branch ? (
        <View className="gap-1">
          <Text variant="small" tone="secondary" className="font-semibold">
            {t('setup.branches.code')}
          </Text>
          <Text mono>{branch.code}</Text>
        </View>
      ) : (
        <FormTextField
          control={control}
          name="code"
          label={t('setup.branches.code')}
          hint={t('setup.branches.codeHint')}
          autoCapitalize="characters"
          maxLength={4}
        />
      )}
      <FormTextField control={control} name="name" label={t('setup.branches.name')} />
      <FormTextField
        control={control}
        name="address"
        label={t('setup.branches.address')}
        multiline
      />
      <FormTextField
        control={control}
        name="phone"
        label={t('setup.branches.phone')}
        keyboardType="phone-pad"
      />
      <FormTextField
        control={control}
        name="receiptFooter"
        label={t('setup.branches.receiptFooter')}
        hint={t('setup.branches.receiptFooterHint')}
        multiline
      />
      <BranchLogo branch={branch} />
      {branch ? <FormCheckbox control={control} name="isActive" label={t('setup.active')} /> : null}
    </EditorCard>
  );
}
