import { zodResolver } from '@hookform/resolvers/zod';
import { Building2 } from 'lucide-react-native';
import { useForm } from 'react-hook-form';
import { useTranslation } from 'react-i18next';
import { View } from 'react-native';
import type { z } from 'zod';

import { Text, useToast } from '@/components/ui';
import { useAdmins } from '@/features/accounts/queries';
import type { BranchDetail } from '@/services/setupApi';

import { FormCheckbox, FormTextField, useSaveError } from '@/components/formFields';
import { BranchLogo } from './BranchLogo';
import { ManageChildren, ManageForm, ManagePage } from './manage';
import { useBranchDetails, useRooms, useSaveBranch } from './queries';
import { branchSchema, type BranchForm } from './schema';

/**
 * Centre head: branches and their receipt details and logo (canvas
 * SA-Branches, W-SA-Branches). The code is fixed once a branch exists,
 * because receipt numbers carry it (PUNE/2026-27/0001).
 */
export function BranchesScreen() {
  const { t } = useTranslation();
  const branches = useBranchDetails();
  const save = useSaveBranch();
  const all = branches.data ?? [];
  const byId = new Map(all.map((branch) => [branch.id, branch]));
  const status = (branch: BranchDetail) => t(branch.isActive ? 'setup.active' : 'setup.inactive');
  const notSet = t('setup.manage.notSet');
  // Canvas "Branch manager": the branch's active office staff.
  const admins = useAdmins();
  const staffOf = (branchId: string) =>
    (admins.data ?? [])
      .filter((admin) => admin.branchId === branchId && admin.status === 'active')
      .map((admin) => admin.fullName)
      .join(', ');

  return (
    <ManagePage
      icon={Building2}
      iconTone="n"
      labels={{
        add: t('setup.branches.add'),
        search: t('setup.branches.search'),
        count: t('setup.branches.count', { count: all.length }),
        name: t('setup.branches.name'),
        pickTitle: t('setup.branches.pickTitle'),
        pickBody: t('setup.branches.pickBody'),
        empty: t('setup.branches.empty'),
        noMatch: t('setup.branches.noMatch'),
      }}
      columns={[
        t('setup.branches.address'),
        t('setup.branches.staff'),
        t('setup.branches.phone'),
        t('setup.manage.status'),
      ]}
      rows={all.map((branch) => ({
        key: branch.id,
        title: branch.name,
        subtitle: [branch.isActive ? null : t('setup.inactive'), staffOf(branch.id) || branch.code]
          .filter(Boolean)
          .join(' · '),
        cells: [
          branch.address ?? notSet,
          staffOf(branch.id) || t('setup.branches.noStaff'),
          branch.phone ?? notSet,
          status(branch),
        ],
      }))}
      pending={branches.isPending}
      error={branches.isError}
      onRetry={() => void branches.refetch()}
      detail={(key) => {
        const branch = byId.get(key);
        if (!branch) return null;
        return {
          title: branch.name,
          subtitle: [branch.code, staffOf(branch.id)].filter(Boolean).join(' · '),
          fields: [
            { label: t('setup.branches.name'), value: branch.name },
            { label: t('setup.branches.code'), value: branch.code },
            { label: t('setup.branches.address'), value: branch.address ?? notSet },
            {
              label: t('setup.branches.staff'),
              value: staffOf(branch.id) || t('setup.branches.noStaff'),
            },
            { label: t('setup.branches.phone'), value: branch.phone ?? notSet },
            { label: t('setup.branches.receiptFooter'), value: branch.receiptFooter ?? notSet },
            { label: t('setup.manage.status'), value: status(branch) },
          ],
          extra: <BranchRooms branchId={branch.id} />,
        };
      }}
      form={(key, done) => (
        <BranchEditor
          key={key ?? 'new'}
          branch={key ? (byId.get(key) ?? null) : null}
          onDone={done}
        />
      )}
      danger={(key) => {
        const branch = byId.get(key);
        if (!branch?.isActive) return null;
        return {
          label: t('setup.manage.makeInactive'),
          confirmTitle: t('setup.manage.makeInactiveTitle', { name: branch.name }),
          body: t('setup.branches.inactiveBody'),
          confirmLabel: t('setup.manage.makeInactive'),
          run: async () => {
            await save.mutateAsync({
              id: branch.id,
              input: {
                code: branch.code,
                name: branch.name,
                address: branch.address,
                phone: branch.phone,
                receiptFooter: branch.receiptFooter,
                isActive: false,
              },
            });
          },
        };
      }}
    />
  );
}

/** Canvas "Rooms in this branch": rooms are added on Setup > Rooms. */
function BranchRooms({ branchId }: { branchId: string }) {
  const { t } = useTranslation();
  const rooms = useRooms(branchId);
  return (
    <ManageChildren
      label={t('setup.branches.rooms')}
      items={(rooms.data ?? []).filter((room) => room.isActive).map((room) => room.name)}
      emptyText={t('setup.branches.noRooms')}
    />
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
    <ManageForm
      title={branch ? t('setup.branches.edit') : t('setup.branches.add')}
      saveLabel={t(branch ? 'setup.manage.saveChanges' : 'setup.branches.add')}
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
    </ManageForm>
  );
}
