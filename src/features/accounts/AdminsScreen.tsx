import { zodResolver } from '@hookform/resolvers/zod';
import { Check, ChevronLeft, ShieldCheck } from 'lucide-react-native';
import { useState } from 'react';
import { Controller, useForm, useWatch } from 'react-hook-form';
import { useTranslation } from 'react-i18next';
import { ScrollView, View } from 'react-native';

import { EditorCard, PageBody, QueryView, SectionHeader } from '@/components/editor';
import { FilterButton } from '@/components/filterButton';
import { FormTextField, useSaveError } from '@/components/formFields';
import { ListSearch } from '@/components/listSearch';
import {
  Avatar,
  Button,
  Card,
  ChipGroup,
  EmptyState,
  Heading,
  ListItem,
  Select,
  StatusLabel,
  Text,
  useToast,
} from '@/components/ui';
import { useBranches } from '@/features/shell/queries';
import { matchesText } from '@/lib/search';
import { useBreakpoint } from '@/lib/useBreakpoint';
import { StickyBar, SubHeader } from '@/features/setup/manage';
import type { AdminAccount, CreatedAccount, PersonStatus } from '@/services/accountsApi';
import { StaffLevelsGrid } from '@/features/policies/StaffLevelsGrid';
import { useStaffLevels } from '@/features/policies/queries';
import { useStaffPermissionsNotInPlan } from '@/features/policies/useTeacherPolicies';
import { legacySwitches, presetLevels, type StaffLevels } from '@/lib/staffLevels';

import { PersonActions } from './PersonActions';
import { PersonInfoFields } from './PersonInfoFields';
import { useAdmins, useCreateStaff, useSaveAdmin } from './queries';
import {
  newAdminSchema,
  staffDetailsSchema,
  type NewAdminForm,
  type StaffDetailsForm,
} from './schema';
import { TemporaryPasswordCard } from './TemporaryPasswordCard';
import { FormUsernameField } from './UsernameField';

/** "Deactivated" / "Deleted" next to a person; nothing when active. */
export function PersonStatusLabel({ status }: { status: PersonStatus }) {
  const { t } = useTranslation();
  if (status === 'active') return null;
  return (
    <StatusLabel
      status={status === 'deleted' ? 'rejected' : 'cancelled'}
      label={t(`accounts.status.${status}`)}
    />
  );
}

export type PersonStatusFilter = PersonStatus | 'all';

/** Active / Deactivated / Deleted / All: a filter button beside a people search. */
export function PersonStatusButton({
  value,
  onChange,
}: {
  value: PersonStatusFilter;
  onChange: (value: PersonStatusFilter) => void;
}) {
  const { t } = useTranslation();
  return (
    <FilterButton<PersonStatusFilter>
      title={t('common.status')}
      value={value}
      onChange={onChange}
      options={(['active', 'inactive', 'deleted', 'all'] as const).map((option) => ({
        value: option,
        label: t(`accounts.students.statuses.${option}`),
      }))}
    />
  );
}

/**
 * SuperAdmin: Admin accounts (ui-context.md "SuperAdmin: Admin account and
 * permissions"). Add an Admin with a preset and switches; tap one to edit
 * details and switches, change username, reset password, deactivate or
 * delete.
 */
export function AdminsScreen() {
  const { t } = useTranslation();
  const admins = useAdmins();
  const branches = useBranches();
  const [editing, setEditing] = useState<AdminAccount | 'new' | null>(null);
  const [created, setCreated] = useState<{ name: string; account: CreatedAccount } | null>(null);
  const [query, setQuery] = useState('');
  const [branchId, setBranchId] = useState('all');
  const [status, setStatus] = useState<PersonStatusFilter>('active');
  const branchName = (id: string | null) => branches.data?.find((b) => b.id === id)?.name ?? '';
  const all = admins.data ?? [];
  const shown = all.filter(
    (admin) =>
      (status === 'all' || admin.status === status) &&
      (branchId === 'all' || admin.branchId === branchId) &&
      matchesText(query, [
        admin.fullName,
        admin.username,
        admin.contactPhone,
        admin.contactEmail,
        branchName(admin.branchId),
      ]),
  );

  // Canvas SA-AddAdmin: adding opens a page of its own.
  if (editing === 'new') {
    return (
      <NewAdminEditor
        onCreated={(name, account) => {
          setEditing(null);
          setCreated({ name, account });
        }}
        onCancel={() => setEditing(null)}
      />
    );
  }

  return (
    <PageBody>
      <View className="gap-3">
        <SectionHeader
          pageTitle
          title={t('accounts.admins.title')}
          extra={
            <Select
              label={t('common.branch')}
              value={branchId}
              onChange={setBranchId}
              options={[
                { value: 'all', label: t('common.allBranches') },
                ...(branches.data ?? []).map((b) => ({ value: b.id, label: b.name })),
              ]}
            />
          }
          actionLabel={editing ? undefined : t('accounts.admins.add')}
          onAction={() => {
            setCreated(null);
            setEditing('new');
          }}
        />
        {created ? (
          <TemporaryPasswordCard
            name={created.name}
            username={created.account.username}
            password={created.account.temporary_password}
            emailedTo={created.account.emailed_to}
            onDone={() => setCreated(null)}
          />
        ) : null}
        {editing ? (
          <AdminEditor key={editing.id} admin={editing} onDone={() => setEditing(null)} />
        ) : null}
        <ListSearch
          value={query}
          onChangeText={setQuery}
          hint={t('accounts.admins.searchHint')}
          filter={<PersonStatusButton value={status} onChange={setStatus} />}
        />
        <QueryView
          pending={admins.isPending}
          error={admins.isError}
          onRetry={() => void admins.refetch()}
        >
          {shown.length ? (
            <View className="gap-2">
              <Text variant="small" tone="secondary" accessibilityLiveRegion="polite">
                {t('common.results', { count: shown.length })}
              </Text>
              <Card padded={false}>
                {shown.map((admin, index) => (
                  <ListItem
                    key={admin.id}
                    left={<Avatar name={admin.fullName} size="sm" tone="soft" />}
                    divider={index > 0}
                    title={admin.fullName}
                    subtitle={[admin.username, branchName(admin.branchId)]
                      .filter(Boolean)
                      .join(' · ')}
                    subtitleLines={2}
                    onPress={() => {
                      setCreated(null);
                      setEditing(admin);
                    }}
                    right={<PersonStatusLabel status={admin.status} />}
                  />
                ))}
              </Card>
            </View>
          ) : (
            <EmptyState
              icon={ShieldCheck}
              message={t(all.length ? 'common.noMatch' : 'accounts.admins.empty')}
            />
          )}
        </QueryView>
      </View>
    </PageBody>
  );
}

function NewAdminEditor({
  onCreated,
  onCancel,
}: {
  onCreated: (name: string, account: CreatedAccount) => void;
  onCancel: () => void;
}) {
  const { t } = useTranslation();
  const create_ = useCreateStaff();
  const toast = useToast();
  const branches = useBranches();
  const error = useSaveError(create_.error);
  const [levels, setLevels] = useState<StaffLevels>(() => presetLevels('frontDesk'));
  const notInPlan = useStaffPermissionsNotInPlan();
  const { control, handleSubmit } = useForm<NewAdminForm>({
    resolver: zodResolver(newAdminSchema),
    defaultValues: {
      fullName: '',
      username: '',
      contactEmail: '',
      contactPhone: '',
      dateOfBirth: '',
      address: '',
      branchId: '',
      permissions: [],
    },
  });

  const fullName = useWatch({ control, name: 'fullName' });

  const onSave = handleSubmit(async (values) => {
    let result;
    try {
      result = await create_.mutateAsync({
        levels,
        info: { dateOfBirth: values.dateOfBirth, address: values.address },
        account: {
          role: 'admin',
          username: values.username.trim(),
          full_name: values.fullName.trim(),
          branch_id: values.branchId,
          permissions: legacySwitches(levels),
          contact_email: values.contactEmail.trim(),
          contact_phone: values.contactPhone.trim(),
        },
      });
    } catch {
      return;
    }
    if (!result.infoSaved) toast.show(t('accounts.infoNotSaved'), 'error');
    onCreated(values.fullName.trim(), result.account);
  });

  const wide = useBreakpoint() !== 'phone';
  const branchField = (
    <Controller
      control={control}
      name="branchId"
      render={({ field, fieldState }) => (
        <View className="gap-1">
          <ChipGroup
            label={t('accounts.fields.branch')}
            value={field.value}
            onChange={field.onChange}
            options={(branches.data ?? []).map((b) => ({ value: b.id, label: b.name }))}
          />
          {fieldState.error?.message ? (
            <Text variant="caption" tone="error" accessibilityRole="alert">
              {t(fieldState.error.message as never)}
            </Text>
          ) : null}
        </View>
      )}
    />
  );
  const name = (
    <FormTextField control={control} name="fullName" label={t('accounts.fields.fullName')} />
  );
  const username = <FormUsernameField control={control} name="username" />;
  const phone = (
    <FormTextField
      control={control}
      name="contactPhone"
      label={t('accounts.fields.phone')}
      keyboardType="phone-pad"
    />
  );
  const email = (
    <FormTextField
      control={control}
      name="contactEmail"
      label={t('accounts.fields.email')}
      hint={t('accounts.fields.emailHint')}
      keyboardType="email-address"
      autoCapitalize="none"
    />
  );
  const grid = (
    <StaffLevelsGrid
      name={fullName.trim() || t('policies.staff.thisPerson')}
      value={levels}
      onChange={setLevels}
      notInPlan={notInPlan}
    />
  );
  const errorLine = error ? (
    <Text tone="error" accessibilityRole="alert">
      {error}
    </Text>
  ) : null;
  const create = (
    <Button
      label={t('accounts.admins.create')}
      icon={Check}
      size="lg"
      className="flex-1"
      loading={create_.isPending}
      onPress={() => void onSave()}
    />
  );

  if (wide) {
    return (
      <ScrollView
        keyboardShouldPersistTaps="handled"
        contentContainerClassName="w-full max-w-content self-center gap-4 px-8 pb-10 pt-2"
      >
        <View className="flex-row items-center gap-2">
          <Button
            label={t('accounts.admins.title')}
            icon={ChevronLeft}
            variant="ghost"
            size="sm"
            onPress={onCancel}
          />
        </View>
        <View>
          <Heading variant="page">{t('accounts.admins.new')}</Heading>
          <Text variant="small" tone="muted">
            {t('accounts.admins.newHint')}
          </Text>
        </View>
        <View className="flex-row items-start gap-4.5">
          <View className="min-w-0 flex-1 gap-4">
            <Card className="gap-3.5">
              <Heading variant="heading">{t('accounts.admins.cardTitle')}</Heading>
              <View className="flex-row gap-3.5">
                <View className="min-w-0 flex-1">{name}</View>
                <View className="min-w-0 flex-1">{username}</View>
              </View>
              <View className="flex-row gap-3.5">
                <View className="min-w-0 flex-1">{phone}</View>
                <View className="min-w-0 flex-1">{email}</View>
              </View>
              {branchField}
              <PersonInfoFields control={control} />
            </Card>
          </View>
          <View className="w-aside gap-4">
            <Card className="gap-3.5">{grid}</Card>
            {errorLine}
            <View className="flex-row">{create}</View>
          </View>
        </View>
      </ScrollView>
    );
  }

  return (
    <View className="flex-1">
      <SubHeader
        title={t('accounts.admins.new')}
        icon={ChevronLeft}
        backLabel={t('setup.manage.back')}
        onBack={onCancel}
      />
      <ScrollView
        keyboardShouldPersistTaps="handled"
        contentContainerClassName="w-full gap-4 px-4 pb-7 pt-2"
      >
        {name}
        {username}
        {phone}
        {email}
        {branchField}
        <PersonInfoFields control={control} />
        {grid}
        {errorLine}
      </ScrollView>
      <StickyBar>{create}</StickyBar>
    </View>
  );
}

/** Loads the person's levels before the editor opens, so nothing is saved over them. */
function AdminEditor({ admin, onDone }: { admin: AdminAccount; onDone: () => void }) {
  const levels = useStaffLevels(admin.id);
  return (
    <QueryView
      pending={levels.isPending}
      error={levels.isError}
      onRetry={() => void levels.refetch()}
    >
      {levels.data ? <AdminEditorForm admin={admin} initial={levels.data} onDone={onDone} /> : null}
    </QueryView>
  );
}

function AdminEditorForm({
  admin,
  initial,
  onDone,
}: {
  admin: AdminAccount;
  initial: StaffLevels;
  onDone: () => void;
}) {
  const { t } = useTranslation();
  const toast = useToast();
  const save = useSaveAdmin();
  const error = useSaveError(save.error);
  const [levels, setLevels] = useState<StaffLevels>(initial);
  const notInPlan = useStaffPermissionsNotInPlan();
  const { control, handleSubmit } = useForm<StaffDetailsForm>({
    resolver: zodResolver(staffDetailsSchema),
    defaultValues: {
      fullName: admin.fullName,
      contactEmail: admin.contactEmail ?? '',
      contactPhone: admin.contactPhone ?? '',
      dateOfBirth: admin.dateOfBirth ?? '',
      address: admin.address ?? '',
    },
  });

  const onSave = handleSubmit(async (values) => {
    try {
      await save.mutateAsync({
        id: admin.id,
        details: values,
        info: { dateOfBirth: values.dateOfBirth, address: values.address },
        levels,
      });
    } catch {
      return;
    }
    toast.show(t('setup.saved'));
    onDone();
  });

  return (
    <EditorCard
      title={t('accounts.admins.edit', { name: admin.fullName })}
      onSave={() => void onSave()}
      onCancel={onDone}
      saving={save.isPending}
      errorMessage={error}
    >
      <FormTextField control={control} name="fullName" label={t('accounts.fields.fullName')} />
      <FormTextField
        control={control}
        name="contactEmail"
        label={t('accounts.fields.email')}
        keyboardType="email-address"
        autoCapitalize="none"
      />
      <FormTextField
        control={control}
        name="contactPhone"
        label={t('accounts.fields.phone')}
        keyboardType="phone-pad"
      />
      <PersonInfoFields control={control} />
      <StaffLevelsGrid
        name={admin.fullName}
        value={levels}
        onChange={setLevels}
        notInPlan={notInPlan}
      />
      <PersonActions person={admin} onDeleted={onDone} />
    </EditorCard>
  );
}
