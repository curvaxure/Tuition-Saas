import { zodResolver } from '@hookform/resolvers/zod';
import { CalendarDays, Check, UserCheck, UserPlus, Users } from 'lucide-react-native';
import { useState, type ReactNode } from 'react';
import { Controller, useForm, useWatch, type Control } from 'react-hook-form';
import { useTranslation } from 'react-i18next';
import { View } from 'react-native';

import { EditorCard, QueryView } from '@/components/editor';
import { FormTextField, useSaveError } from '@/components/formFields';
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
import {
  DataTable,
  Fab,
  OfficePage,
  PanelCard,
  PersonPhoto,
  type TableColumn,
} from '@/features/office';
import { useWorkingBranch } from '@/features/setup/parts';
import { useSubjects } from '@/features/setup/queries';
import { formatDate, todayIst } from '@/lib/dates';
import { useBreakpoint } from '@/lib/useBreakpoint';
import { formatRupees, paiseToRupeesText, rupeesToPaise } from '@/lib/money';
import { matchesText } from '@/lib/search';
import type { CreatedAccount, TeacherAccount, TeacherSubject } from '@/services/accountsApi';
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
import { Pair } from './StudentEditor';
import {
  newTeacherSchema,
  type NewTeacherForm,
  type TeacherForm,
  editTeacherSchema,
  type EditTeacherForm,
} from './schema';
import { FormChipPicks, PayModelPicker, TeacherFormFrame, TeachesRow } from './TeacherForm';
import { TeacherProfile, type TeacherFacts } from './TeacherProfile';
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
  const rights = useAccountRights('teachers');
  const teachers = useTeachers(branchId);
  // A Centre head who teaches is chosen in lessons but managed on their own profile.
  const staffTeachers = (teachers.data ?? []).filter((teacher) => !teacher.isCentreHead);
  const [editing, setEditing] = useState<Editing>(null);
  const [viewing, setViewing] = useState<string | null>(null);
  const wide = useBreakpoint() !== 'phone';
  const [created, setCreated] = useState<{ name: string; account: CreatedAccount } | null>(null);
  const branchSubjects = useSubjects(branchId ? [branchId] : []);
  const [query, setQuery] = useState('');
  const [subjectId, setSubjectId] = useState('all');
  const [status, setStatus] = useState<PersonStatusFilter>('active');
  const branch = branches.find((b) => b.id === branchId);

  if (!branch) {
    return (
      <OfficePage>
        <EmptyState icon={Users} message={t('accounts.teachers.pickBranch')} />
      </OfficePage>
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
  const subjectName = new Map((branchSubjects.data ?? []).map((s) => [s.id, s.name]));
  const branchName = new Map(branches.map((b) => [b.id, b.name]));
  const facts = (teacher: TeacherAccount): TeacherFacts => ({
    subjects: teacher.subjects
      .filter((s) => s.branchId === branch.id)
      .map((s) => subjectName.get(s.id))
      .filter(Boolean)
      .join(', '),
    branches: teacher.branchIds
      .map((id) => branchName.get(id))
      .filter(Boolean)
      .join(', '),
    pay: payLine(teacher),
  });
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
  // The open teacher, kept fresh from the list after a save.
  const opened = viewing ? (all.find((teacher) => teacher.id === viewing) ?? null) : null;
  const addTeacher = rights.manage && !editing ? () => open('new') : undefined;

  if (editing === 'new') {
    return (
      <OfficePage>
        <NewTeacherEditor
          place={place}
          onCreated={(name, account) => {
            setEditing(null);
            setCreated({ name, account });
          }}
          onCancel={() => setEditing(null)}
        />
      </OfficePage>
    );
  }

  if (opened && editing !== 'existing') {
    return (
      <OfficePage>
        {editing ? (
          <TeacherEditor
            key={editing.id}
            teacher={editing}
            place={place}
            onDone={() => setEditing(null)}
          />
        ) : (
          <TeacherProfile
            teacher={opened}
            facts={facts(opened)}
            onBack={() => setViewing(null)}
            onEdit={rights.manage ? () => open(opened) : undefined}
            account={
              rights.manage ? (
                <TeacherAccountActions
                  teacher={opened}
                  branch={branch}
                  onGone={() => setViewing(null)}
                />
              ) : undefined
            }
          />
        )}
      </OfficePage>
    );
  }

  return (
    <View className="flex-1">
      <OfficePage fabSpace={!wide && Boolean(addTeacher)}>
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
        {editing === 'existing' ? (
          <ExistingTeacherEditor
            branch={branch}
            listed={staffTeachers}
            onDone={() => setEditing(null)}
          />
        ) : null}
        <View className="flex-row flex-wrap items-center gap-2">
          <View className="min-w-0 flex-1">
            <ListSearch
              value={query}
              onChangeText={setQuery}
              hint={t('accounts.teachers.searchHint')}
              filter={<PersonStatusButton value={status} onChange={setStatus} />}
            />
          </View>
          {wide && subjectOptions.length > 1 ? (
            <Select
              label={t('common.subject')}
              value={subjectId}
              onChange={setSubjectId}
              options={[
                { value: 'all', label: t('common.allSubjects') },
                ...subjectOptions.map((s) => ({ value: s.id, label: s.name })),
              ]}
            />
          ) : null}
          {wide && addTeacher ? (
            <Button label={t('accounts.teachers.add')} icon={UserCheck} onPress={addTeacher} />
          ) : null}
        </View>
        {rights.manage && !isSuperAdmin && !editing ? (
          <Button
            label={t('accounts.teachers.existing')}
            icon={UserPlus}
            variant="ghost"
            size="sm"
            onPress={() => open('existing')}
          />
        ) : null}
        <QueryView
          pending={teachers.isPending}
          error={teachers.isError}
          onRetry={() => void teachers.refetch()}
        >
          {shown.length ? (
            <View className="gap-2">
              <Text variant="small" tone="muted" accessibilityLiveRegion="polite">
                {t('common.results', { count: shown.length })}
              </Text>
              {wide ? (
                <PanelCard title={t('accounts.teachers.allTitle')}>
                  <TeacherTable
                    rows={shown}
                    facts={facts}
                    onOpen={(teacher) => setViewing(teacher.id)}
                  />
                </PanelCard>
              ) : (
                <Card padded={false}>
                  {shown.map((teacher, index) => {
                    const f = facts(teacher);
                    return (
                      <ListItem
                        key={teacher.id}
                        left={<PersonPhoto name={teacher.fullName} fileId={null} />}
                        title={teacher.fullName}
                        subtitle={[f.subjects, f.branches].filter(Boolean).join(' · ')}
                        divider={index > 0}
                        onPress={() => setViewing(teacher.id)}
                        right={<PersonStatusLabel status={teacher.status} />}
                      />
                    );
                  })}
                </Card>
              )}
            </View>
          ) : (
            <EmptyState
              icon={Users}
              message={t(all.length ? 'common.noMatch' : 'accounts.teachers.empty')}
            />
          )}
        </QueryView>
      </OfficePage>
      {!wide && addTeacher ? (
        <Fab label={t('accounts.teachers.add')} icon={UserCheck} onPress={addTeacher} />
      ) : null}
    </View>
  );
}

/** W-A-Teachers table: teacher, subjects, branches, pay and status. */
function TeacherTable({
  rows,
  facts,
  onOpen,
}: {
  rows: TeacherAccount[];
  facts: (teacher: TeacherAccount) => TeacherFacts;
  onOpen: (teacher: TeacherAccount) => void;
}) {
  const { t } = useTranslation();
  const columns: TableColumn[] = [
    { key: 'teacher', label: t('accounts.teachers.col.teacher'), grow: 1.5 },
    { key: 'subjects', label: t('accounts.teachers.subjectsAll'), grow: 1.3 },
    { key: 'branches', label: t('accounts.teachers.branches'), grow: 1.2 },
    { key: 'pay', label: t('accounts.teachers.col.pay') },
    { key: 'status', label: t('common.status') },
  ];
  return (
    <DataTable
      columns={columns}
      rows={rows}
      rowKey={(teacher) => teacher.id}
      rowLabel={(teacher) => teacher.fullName}
      onRowPress={onOpen}
      renderCell={(teacher, column) => {
        const f = facts(teacher);
        switch (column.key) {
          case 'teacher':
            return (
              <View className="flex-row items-center gap-2">
                <PersonPhoto name={teacher.fullName} fileId={null} />
                <Text variant="bodyStrong" numberOfLines={1} className="flex-1">
                  {teacher.fullName}
                </Text>
              </View>
            );
          case 'subjects':
            return f.subjects || '–';
          case 'branches':
            return f.branches || '–';
          case 'pay':
            return f.pay || '–';
          default:
            return <PersonStatusLabel status={teacher.status} />;
        }
      }}
    />
  );
}

/** Reset password, deactivate, delete; or take off the branch when they work elsewhere. */
function TeacherAccountActions({
  teacher,
  branch,
  onGone,
}: {
  teacher: TeacherAccount;
  branch: Branch;
  onGone: () => void;
}) {
  const canDelete = useCanManage(teacher.id, 'delete');
  return (
    <View className="gap-3">
      <PersonActions person={teacher} canDelete={canDelete === true} onDeleted={onGone} />
      {canDelete === false && teacher.status !== 'deleted' ? (
        <RemoveFromBranch teacher={teacher} branch={branch} onDone={onGone} />
      ) : null}
    </View>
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

/** Subjects (chips) and, for the Centre head, branches; shared by both editors. */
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
      label: grouped ? `${s.name} · ${branchName(s.branchId)}` : s.name,
    }));

  return (
    <>
      {subjects.pending ? null : options.length ? (
        <FormChipPicks
          control={control}
          name="subjectIds"
          label={
            place.allBranches
              ? t('accounts.teachers.subjectsAll')
              : t('accounts.teachers.subjects', { branch: place.branch.name })
          }
          options={options}
        />
      ) : (
        <Text variant="small" tone="secondary">
          {t('accounts.teachers.noSubjects')}
        </Text>
      )}
      {place.allBranches ? (
        <FormChipPicks
          control={control}
          name="branchIds"
          label={t('accounts.teachers.branches')}
          options={place.allBranches.map((b) => ({ value: b.id, label: b.name }))}
        />
      ) : null}
    </>
  );
}

/** Pay model, rate and (when editing) the month it applies from. */
function PayFields({
  control,
  rows,
  from,
  note,
}: {
  control: Control<TeacherForm>;
  /** Radio rows (phone Add teacher) instead of segments. */
  rows?: boolean;
  /** The "From" picker beside the rate (Edit teacher). */
  from?: ReactNode;
  note: string;
}) {
  return (
    <>
      <Controller
        control={control}
        name="payModel"
        render={({ field }) => (
          <PayModelPicker value={field.value} onChange={field.onChange} rows={rows} />
        )}
      />
      <Pair>
        <RateField control={control} />
        {from ?? null}
      </Pair>
      <Text variant="small" tone="muted">
        {note}
      </Text>
    </>
  );
}

function RateField({ control }: { control: Control<TeacherForm> }) {
  const { t } = useTranslation();
  return (
    <FormTextField
      control={control}
      name="rate"
      label={t('accounts.teachers.rate')}
      keyboardType="decimal-pad"
    />
  );
}

function ContactFields({ control }: { control: Control<TeacherForm> }) {
  const { t } = useTranslation();
  return (
    <Pair>
      <FormTextField
        control={control}
        name="contactPhone"
        label={t('accounts.fields.phone')}
        keyboardType="phone-pad"
      />
      <FormTextField
        control={control}
        name="contactEmail"
        label={t('accounts.fields.email')}
        hint={t('accounts.fields.emailHint')}
        keyboardType="email-address"
        autoCapitalize="none"
      />
    </Pair>
  );
}

/** The error line, then Cancel and the main button (full width on phones). */
function FormFooter({
  label,
  saving,
  error,
  onSave,
  onCancel,
}: {
  label: string;
  saving: boolean;
  error: string | null;
  onSave: () => void;
  onCancel: () => void;
}) {
  const { t } = useTranslation();
  const wide = useBreakpoint() !== 'phone';
  return (
    <View className="gap-3">
      {error ? (
        <Text tone="error" accessibilityRole="alert" accessibilityLiveRegion="polite">
          {error}
        </Text>
      ) : null}
      <View className="flex-row justify-end gap-2.5">
        <Button label={t('setup.cancel')} variant="outline" disabled={saving} onPress={onCancel} />
        <Button
          label={label}
          icon={Check}
          loading={saving}
          className={wide ? undefined : 'flex-1'}
          onPress={onSave}
        />
      </View>
    </View>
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
  const wide = useBreakpoint() !== 'phone';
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
    <TeacherFormFrame
      title={t('accounts.teachers.add')}
      subtitle={t('accounts.teachers.form.addSub')}
      details={
        <>
          <Pair>
            <FormTextField
              control={control}
              name="fullName"
              label={t('accounts.fields.fullName')}
            />
            <FormUsernameField control={control} name="username" />
          </Pair>
          <ContactFields control={shared} />
          <PersonInfoFields control={control} />
        </>
      }
      teaching={
        <TeachingFields
          control={shared}
          place={place}
          subjects={{ pending: subjects.isPending, data: subjects.data ?? [] }}
          assigned={[]}
        />
      }
      teaches={<TeachesRow />}
      pay={<PayFields control={shared} rows={!wide} note={t('accounts.teachers.form.payNote')} />}
      footer={
        <FormFooter
          label={t('accounts.teachers.form.create')}
          saving={create.isPending}
          error={error}
          onSave={() => void onSave()}
          onCancel={onCancel}
        />
      }
    />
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
    <TeacherFormFrame
      title={t('accounts.teachers.form.editTitle')}
      subtitle={teacher.fullName}
      details={
        <>
          <Pair>
            <FormTextField
              control={control}
              name="fullName"
              label={t('accounts.fields.fullName')}
            />
            <TextField
              label={t('accounts.username.label')}
              value={teacher.username}
              editable={false}
            />
          </Pair>
          <ContactFields control={shared} />
          <PersonInfoFields control={control} />
        </>
      }
      teaching={
        <TeachingFields
          control={shared}
          place={place}
          subjects={{ pending: subjects.isPending, data: subjects.data ?? [] }}
          assigned={teacher.subjects.map((s) => s.id)}
        />
      }
      teaches={<TeachesRow />}
      pay={
        <PayFields
          control={shared}
          note={t('accounts.teachers.payBranchNote', { branch: place.branch.name })}
          from={
            <Select<'this' | 'next'>
              variant="field"
              icon={CalendarDays}
              label={t('accounts.teachers.payFrom')}
              options={[
                { value: 'this', label: formatDate(payMonth('this')) },
                { value: 'next', label: formatDate(payMonth('next')) },
              ]}
              value={payFrom}
              onChange={setPayFrom}
            />
          }
        />
      }
      footer={
        <FormFooter
          label={t('accounts.profile.saveChanges')}
          saving={save.isPending}
          error={error}
          onSave={() => void onSave()}
          onCancel={onDone}
        />
      }
    />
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
