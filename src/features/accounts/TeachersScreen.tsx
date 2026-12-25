import { zodResolver } from '@hookform/resolvers/zod';
import { UserPlus, Users } from 'lucide-react-native';
import { useState } from 'react';
import { Controller, useForm, useWatch, type Control } from 'react-hook-form';
import { useTranslation } from 'react-i18next';
import { View } from 'react-native';

import { ChoiceChips, EditorCard, PageBody, QueryView, SectionHeader } from '@/components/editor';
import { FormPickList, FormTextField, useSaveError } from '@/components/formFields';
import { ListSearch } from '@/components/listSearch';
import {
  Banner,
  Button,
  Card,
  EmptyState,
  ListItem,
  Select,
  Text,
  TextField,
  useToast,
} from '@/components/ui';
import { useWorkingBranch } from '@/features/setup/parts';
import { useSubjects } from '@/features/setup/queries';
import { todayIst } from '@/lib/dates';
import { formatRupees, paiseToRupeesText, rupeesToPaise } from '@/lib/money';
import { matchesText } from '@/lib/search';
import type {
  CreatedAccount,
  PayModel,
  TeacherAccount,
  TeacherSubject,
} from '@/services/accountsApi';
import type { SubjectRow } from '@/services/setupApi';

import { PersonStatusButton, PersonStatusLabel, type PersonStatusFilter } from './AdminsScreen';
import { useAccountRights } from './rights';
import { PersonActions } from './PersonActions';
import { PersonInfoFields } from './PersonInfoFields';
import {
  useCanManage,
  useCreateStaff,
  useFindTeacher,
  useSaveTeacher,
  useTeacherBranch,
  useTeachers,
} from './queries';
import {
  newTeacherSchema,
  PAY_MODELS,
  type NewTeacherForm,
  type TeacherForm,
  editTeacherSchema,
  type EditTeacherForm,
} from './schema';
import { TemporaryPasswordCard } from './TemporaryPasswordCard';
import { FormUsernameField } from './UsernameField';

interface Branch {
  id: string;
  name: string;
}

/**
 * Where the editors work: the branch on screen, and for the SuperAdmin
 * every branch (they tick a teacher's branches; an Admin works in their
 * own branch only).
 */
interface Place {
  branch: Branch;
  allBranches: Branch[] | null;
}

type Editing = TeacherAccount | 'new' | 'existing' | null;

/**
 * Teachers of a branch (ui-context.md "Accounts"). Admin: add a teacher
 * with pay and the branch's subjects, add one who works in another branch,
 * edit, take one off the branch, and the account actions (delete only
 * when they work nowhere else: can_manage_person 'delete'). SuperAdmin:
 * the same for the branch picked in the top bar, and ticks branches.
 */
export function TeachersScreen() {
  const { t } = useTranslation();
  const { branchId, branches, isSuperAdmin } = useWorkingBranch();
  const rights = useAccountRights();
  const teachers = useTeachers(branchId);
  // A Centre head who teaches is chosen in lessons but managed on their own profile.
  const staffTeachers = (teachers.data ?? []).filter((teacher) => !teacher.isCentreHead);
  const [editing, setEditing] = useState<Editing>(null);
  const [created, setCreated] = useState<{ name: string; account: CreatedAccount } | null>(null);
  const branchSubjects = useSubjects(branchId ? [branchId] : []);
  const [query, setQuery] = useState('');
  const [subjectId, setSubjectId] = useState('all');
  const [status, setStatus] = useState<PersonStatusFilter>('active');
  const branch = branches.find((b) => b.id === branchId);

  if (!branch) {
    return (
      <PageBody>
        <EmptyState icon={Users} message={t('accounts.teachers.pickBranch')} />
      </PageBody>
    );
  }
  const place: Place = { branch, allBranches: isSuperAdmin ? branches : null };
  const open = (next: Editing) => {
    setCreated(null);
    setEditing(next);
  };

  const payLine = (teacher: TeacherAccount) =>
    rights.seePay && teacher.payModel !== null && teacher.ratePaise !== null
      ? t(`accounts.teachers.rateShort.${teacher.payModel}`, {
          amount: formatRupees(teacher.ratePaise),
        })
      : '';

  const subjectOptions = (branchSubjects.data ?? []).filter((s) => s.branchId === branch.id);
  const all = staffTeachers;
  const shown = all.filter(
    (teacher) =>
      (status === 'all' || teacher.status === status) &&
      (subjectId === 'all' || teacher.subjects.some((s) => s.id === subjectId)) &&
      matchesText(query, [
        teacher.fullName,
        teacher.username,
        teacher.contactPhone,
        teacher.contactEmail,
      ]),
  );

  return (
    <PageBody>
      <View className="gap-3">
        <SectionHeader
          pageTitle
          title={t('accounts.teachers.title')}
          extra={
            <Select
              label={t('common.subject')}
              value={subjectId}
              onChange={setSubjectId}
              options={[
                { value: 'all', label: t('common.allSubjects') },
                ...subjectOptions.map((s) => ({ value: s.id, label: s.name })),
              ]}
            />
          }
          actionLabel={editing || !rights.manage ? undefined : t('accounts.teachers.add')}
          onAction={() => open('new')}
        />
        {rights.manage && !isSuperAdmin && !editing ? (
          <Button
            label={t('accounts.teachers.existing')}
            icon={UserPlus}
            variant="ghost"
            align="start"
            onPress={() => open('existing')}
          />
        ) : null}
        {rights.manage ? null : <Banner tone="info" message={t('accounts.teachers.readOnly')} />}
        {created ? (
          <TemporaryPasswordCard
            name={created.name}
            username={created.account.username}
            password={created.account.temporary_password}
            emailedTo={created.account.emailed_to}
            onDone={() => setCreated(null)}
          />
        ) : null}
        {editing === 'new' ? (
          <NewTeacherEditor
            place={place}
            onCreated={(name, account) => {
              setEditing(null);
              setCreated({ name, account });
            }}
            onCancel={() => setEditing(null)}
          />
        ) : editing === 'existing' ? (
          <ExistingTeacherEditor
            branch={branch}
            listed={staffTeachers}
            onDone={() => setEditing(null)}
          />
        ) : editing ? (
          <TeacherEditor
            key={editing.id}
            teacher={editing}
            place={place}
            onDone={() => setEditing(null)}
          />
        ) : null}
        <ListSearch
          value={query}
          onChangeText={setQuery}
          hint={t('accounts.teachers.searchHint')}
          filter={<PersonStatusButton value={status} onChange={setStatus} />}
        />
        <QueryView
          pending={teachers.isPending}
          error={teachers.isError}
          onRetry={() => void teachers.refetch()}
        >
          {shown.length ? (
            <View className="gap-2">
              <Text variant="small" tone="secondary" accessibilityLiveRegion="polite">
                {t('common.results', { count: shown.length })}
              </Text>
              <Card padded={false}>
                {shown.map((teacher) => (
                  <ListItem
                    key={teacher.id}
                    title={teacher.fullName}
                    subtitle={[
                      teacher.username,
                      t('accounts.teachers.subjectCount', {
                        count: teacher.subjects.filter((s) => s.branchId === branch.id).length,
                      }),
                      payLine(teacher),
                    ]
                      .filter(Boolean)
                      .join(' · ')}
                    subtitleLines={2}
                    onPress={rights.manage ? () => open(teacher) : undefined}
                    right={<PersonStatusLabel status={teacher.status} />}
                  />
                ))}
              </Card>
            </View>
          ) : (
            <EmptyState
              icon={Users}
              message={t(all.length ? 'common.noMatch' : 'accounts.teachers.empty')}
            />
          )}
        </QueryView>
      </View>
    </PageBody>
  );
}

/** Subjects the editors can offer: the branch's, or every branch's for the SuperAdmin. */
function usePlaceSubjects(place: Place) {
  return useSubjects(place.allBranches ? 'all' : [place.branch.id]);
}

/** The ticked subject ids that belong to the ticked branches, with their branch. */
function pickedSubjects(
  subjectIds: readonly string[],
  branchIds: readonly string[],
  subjects: readonly SubjectRow[],
): TeacherSubject[] {
  return subjects
    .filter((s) => subjectIds.includes(s.id) && branchIds.includes(s.branchId))
    .map((s) => ({ id: s.id, branchId: s.branchId }));
}

/** Branches (SuperAdmin), pay model, rate and subjects; shared by both editors. */
function TeachingFields({
  control,
  place,
  subjects,
  assigned,
}: {
  control: Control<TeacherForm>;
  place: Place;
  subjects: { pending: boolean; data: readonly SubjectRow[] };
  /** Subjects already ticked: kept in the list even when made inactive. */
  assigned: readonly string[];
}) {
  const { t } = useTranslation();
  const branchIds = useWatch({ control, name: 'branchIds' });
  const grouped = branchIds.length > 1;
  const branchName = (id: string) => place.allBranches?.find((b) => b.id === id)?.name ?? '';
  const options = subjects.data
    .filter((s) => branchIds.includes(s.branchId))
    .filter((s) => s.isActive || assigned.includes(s.id))
    .map((s) => ({
      value: s.id,
      label: s.name,
      group: grouped ? branchName(s.branchId) : undefined,
    }));

  return (
    <>
      {place.allBranches ? (
        <FormPickList
          control={control}
          name="branchIds"
          label={t('accounts.teachers.branches')}
          options={place.allBranches.map((b) => ({ value: b.id, label: b.name }))}
          allLabel={t('accounts.teachers.allBranches')}
        />
      ) : null}
      <View className="gap-2">
        <Text variant="small" tone="secondary" className="font-semibold">
          {t('accounts.teachers.payModel')}
        </Text>
        <Controller
          control={control}
          name="payModel"
          render={({ field }) => (
            <ChoiceChips<PayModel>
              label={t('accounts.teachers.payModel')}
              options={PAY_MODELS.map((value) => ({
                value,
                label: t(`accounts.teachers.payModels.${value}`),
              }))}
              value={field.value}
              onChange={field.onChange}
            />
          )}
        />
      </View>
      <FormTextField
        control={control}
        name="rate"
        label={t('accounts.teachers.rate')}
        keyboardType="decimal-pad"
      />
      {subjects.pending ? null : options.length ? (
        <FormPickList
          control={control}
          name="subjectIds"
          label={
            place.allBranches
              ? t('accounts.teachers.subjectsAll')
              : t('accounts.teachers.subjects', { branch: place.branch.name })
          }
          options={options}
          allLabel={t('accounts.teachers.allSubjects')}
        />
      ) : (
        <Text variant="small" tone="secondary">
          {t('accounts.teachers.noSubjects')}
        </Text>
      )}
    </>
  );
}

function ContactFields({ control }: { control: Control<TeacherForm> }) {
  const { t } = useTranslation();
  return (
    <>
      <FormTextField
        control={control}
        name="contactEmail"
        label={t('accounts.fields.email')}
        hint={t('accounts.fields.emailHint')}
        keyboardType="email-address"
        autoCapitalize="none"
      />
      <FormTextField
        control={control}
        name="contactPhone"
        label={t('accounts.fields.phone')}
        keyboardType="phone-pad"
      />
    </>
  );
}

function NewTeacherEditor({
  place,
  onCreated,
  onCancel,
}: {
  place: Place;
  onCreated: (name: string, account: CreatedAccount) => void;
  onCancel: () => void;
}) {
  const { t } = useTranslation();
  const create = useCreateStaff();
  const toast = useToast();
  const subjects = usePlaceSubjects(place);
  const error = useSaveError(create.error);
  const { control, handleSubmit } = useForm<NewTeacherForm>({
    resolver: zodResolver(newTeacherSchema),
    defaultValues: {
      fullName: '',
      username: '',
      contactEmail: '',
      contactPhone: '',
      dateOfBirth: '',
      address: '',
      branchIds: [place.branch.id],
      payModel: 'per_lecture',
      rate: '',
      subjectIds: [],
    },
  });
  // The fields shared with the edit form; the username is only here.
  const shared = control as unknown as Control<TeacherForm>;

  const onSave = handleSubmit(async (values) => {
    let result;
    try {
      result = await create.mutateAsync({
        info: { dateOfBirth: values.dateOfBirth, address: values.address },
        account: {
          role: 'teacher',
          username: values.username.trim(),
          full_name: values.fullName.trim(),
          branch_ids: values.branchIds,
          pay_model: values.payModel,
          rate_paise: rupeesToPaise(values.rate),
          subject_ids: pickedSubjects(values.subjectIds, values.branchIds, subjects.data ?? []).map(
            (s) => s.id,
          ),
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

  return (
    <EditorCard
      title={t('accounts.teachers.new')}
      onSave={() => void onSave()}
      onCancel={onCancel}
      saving={create.isPending}
      errorMessage={error}
    >
      <FormTextField control={control} name="fullName" label={t('accounts.fields.fullName')} />
      <FormUsernameField control={control} name="username" />
      <ContactFields control={shared} />
      <PersonInfoFields control={control} />
      <TeachingFields
        control={shared}
        place={place}
        subjects={{ pending: subjects.isPending, data: subjects.data ?? [] }}
        assigned={[]}
      />
    </EditorCard>
  );
}

function TeacherEditor({
  teacher,
  place,
  onDone,
}: {
  teacher: TeacherAccount;
  place: Place;
  onDone: () => void;
}) {
  const { t } = useTranslation();
  const toast = useToast();
  const save = useSaveTeacher();
  const subjects = usePlaceSubjects(place);
  const canDelete = useCanManage(teacher.id, 'delete');
  const error = useSaveError(save.error);
  const { control, handleSubmit } = useForm<EditTeacherForm>({
    resolver: zodResolver(editTeacherSchema),
    defaultValues: {
      fullName: teacher.fullName,
      contactEmail: teacher.contactEmail ?? '',
      contactPhone: teacher.contactPhone ?? '',
      dateOfBirth: teacher.dateOfBirth ?? '',
      address: teacher.address ?? '',
      branchIds: place.allBranches ? teacher.branchIds : [place.branch.id],
      payModel: teacher.payModel ?? 'per_lecture',
      rate: teacher.ratePaise === null ? '0' : paiseToRupeesText(teacher.ratePaise),
      subjectIds: teacher.subjects.map((s) => s.id),
    },
  });

  const [payFrom, setPayFrom] = useState<'this' | 'next'>('this');

  // The shared field groups only read the fields every teacher form has.
  const shared = control as unknown as Control<TeacherForm>;

  const onSave = handleSubmit(async (values) => {
    const ratePaise = rupeesToPaise(values.rate);
    const detailsChanged =
      values.fullName.trim() !== teacher.fullName ||
      values.contactEmail.trim() !== (teacher.contactEmail ?? '') ||
      values.contactPhone.trim() !== (teacher.contactPhone ?? '');
    const infoChanged =
      values.dateOfBirth !== (teacher.dateOfBirth ?? '') ||
      values.address.trim() !== (teacher.address ?? '');
    const payChanged = values.payModel !== teacher.payModel || ratePaise !== teacher.ratePaise;
    try {
      await save.mutateAsync({
        id: teacher.id,
        details: detailsChanged
          ? {
              fullName: values.fullName,
              contactEmail: values.contactEmail,
              contactPhone: values.contactPhone,
            }
          : null,
        info: infoChanged ? { dateOfBirth: values.dateOfBirth, address: values.address } : null,
        pay: payChanged
          ? {
              branchId: place.branch.id,
              month: payMonth(payFrom),
              payModel: values.payModel,
              ratePaise,
            }
          : null,
        branches: place.allBranches ? { current: teacher.branchIds, next: values.branchIds } : null,
        subjects: {
          current: teacher.subjects,
          next: pickedSubjects(values.subjectIds, values.branchIds, subjects.data ?? []),
        },
      });
    } catch {
      return;
    }
    toast.show(t('setup.saved'));
    onDone();
  });

  return (
    <EditorCard
      title={t('accounts.teachers.edit', { name: teacher.fullName })}
      onSave={() => void onSave()}
      onCancel={onDone}
      saving={save.isPending}
      errorMessage={error}
    >
      <FormTextField control={control} name="fullName" label={t('accounts.fields.fullName')} />
      <ContactFields control={shared} />
      <PersonInfoFields control={control} />
      <TeachingFields
        control={shared}
        place={place}
        subjects={{ pending: subjects.isPending, data: subjects.data ?? [] }}
        assigned={teacher.subjects.map((s) => s.id)}
      />
      <ChoiceChips<'this' | 'next'>
        label={t('accounts.teachers.payFrom')}
        options={[
          { value: 'this', label: t('accounts.teachers.payThisMonth') },
          { value: 'next', label: t('accounts.teachers.payNextMonth') },
        ]}
        value={payFrom}
        onChange={setPayFrom}
      />
      <Text variant="small" tone="secondary">
        {t('accounts.teachers.payBranchNote', { branch: place.branch.name })}
      </Text>
      <PersonActions person={teacher} canDelete={canDelete === true} onDeleted={onDone} />
      {canDelete === false && teacher.status !== 'deleted' ? (
        <RemoveFromBranch teacher={teacher} branch={place.branch} onDone={onDone} />
      ) : null}
    </EditorCard>
  );
}

/** First day of this month or the next (India date), for a pay change. */
export function payMonth(from: 'this' | 'next', today: string = todayIst()): string {
  const year = Number(today.slice(0, 4));
  const month = Number(today.slice(5, 7));
  if (from === 'this') return `${today.slice(0, 7)}-01`;
  return month === 12 ? `${year + 1}-01-01` : `${year}-${String(month + 1).padStart(2, '0')}-01`;
}

/** Admin: a teacher who also works elsewhere is taken off this branch instead of deleted. */
function RemoveFromBranch({
  teacher,
  branch,
  onDone,
}: {
  teacher: TeacherAccount;
  branch: Branch;
  onDone: () => void;
}) {
  const { t } = useTranslation();
  const toast = useToast();
  const change = useTeacherBranch();
  const error = useSaveError(change.error);
  const [confirming, setConfirming] = useState(false);

  const remove = async () => {
    try {
      await change.mutateAsync({ id: teacher.id, branchId: branch.id, on: false });
    } catch {
      return;
    }
    toast.show(t('accounts.teachers.removed', { name: teacher.fullName, branch: branch.name }));
    onDone();
  };

  return (
    <View className="gap-3">
      <Text variant="small" tone="secondary">
        {t('accounts.teachers.otherBranchNote', { branch: branch.name })}
      </Text>
      {confirming ? (
        <Card className="gap-3">
          <Text variant="bodyStrong">
            {t('accounts.teachers.removeTitle', { name: teacher.fullName, branch: branch.name })}
          </Text>
          <Text tone="secondary">{t('accounts.teachers.removeBody', { branch: branch.name })}</Text>
          {error ? (
            <Text tone="error" accessibilityRole="alert">
              {error}
            </Text>
          ) : null}
          <View className="flex-row flex-wrap gap-2">
            <Button
              label={t('accounts.teachers.remove', { branch: branch.name })}
              variant="danger"
              loading={change.isPending}
              onPress={() => void remove()}
            />
            <Button
              label={t('common.cancel')}
              variant="ghost"
              disabled={change.isPending}
              onPress={() => setConfirming(false)}
            />
          </View>
        </Card>
      ) : (
        <Button
          label={t('accounts.teachers.remove', { branch: branch.name })}
          variant="secondary"
          align="start"
          onPress={() => setConfirming(true)}
        />
      )}
    </View>
  );
}

/** Admin: add a teacher who works in another branch, by exact username. */
function ExistingTeacherEditor({
  branch,
  listed,
  onDone,
}: {
  branch: Branch;
  listed: readonly TeacherAccount[];
  onDone: () => void;
}) {
  const { t } = useTranslation();
  const toast = useToast();
  const find = useFindTeacher();
  const add = useTeacherBranch();
  const error = useSaveError(find.error ?? add.error);
  const [username, setUsername] = useState('');
  const found = find.data;
  const already = found ? listed.some((teacher) => teacher.id === found.id) : false;

  const onSave = async () => {
    if (!found || already) {
      if (username.trim()) find.mutate(username.trim());
      return;
    }
    try {
      await add.mutateAsync({ id: found.id, branchId: branch.id, on: true });
    } catch {
      return;
    }
    toast.show(t('accounts.teachers.added', { name: found.fullName, branch: branch.name }));
    onDone();
  };

  return (
    <EditorCard
      title={t('accounts.teachers.existingTitle')}
      onSave={() => void onSave()}
      onCancel={onDone}
      saving={add.isPending}
      errorMessage={error}
    >
      <View className="gap-2">
        <TextField
          label={t('accounts.username.label')}
          hint={t('accounts.teachers.existingHint')}
          value={username}
          onChangeText={(text) => {
            setUsername(text);
            find.reset();
          }}
          autoCapitalize="none"
          autoCorrect={false}
          onSubmitEditing={() => username.trim() && find.mutate(username.trim())}
        />
        <Button
          label={t('accounts.teachers.find')}
          variant="secondary"
          align="start"
          loading={find.isPending}
          disabled={!username.trim()}
          onPress={() => find.mutate(username.trim())}
        />
      </View>
      {find.isSuccess ? (
        <Text accessibilityLiveRegion="polite" tone={found && !already ? 'primary' : 'secondary'}>
          {found
            ? already
              ? t('accounts.teachers.alreadyHere', { name: found.fullName, branch: branch.name })
              : t('accounts.teachers.addTo', { name: found.fullName, branch: branch.name })
            : t('accounts.teachers.notFound')}
        </Text>
      ) : null}
    </EditorCard>
  );
}
