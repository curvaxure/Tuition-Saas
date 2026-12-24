import { router } from 'expo-router';
import { Phone, PhoneCall, Plus, UserPlus } from 'lucide-react-native';
import { useMemo, useState } from 'react';
import { useTranslation } from 'react-i18next';
import { Linking, View } from 'react-native';

import { ChoiceChips, PageBody, QueryView } from '@/components/editor';
import { FilterButton } from '@/components/filterButton';
import { useSaveError } from '@/components/formFields';
import { ListSearch } from '@/components/listSearch';
import {
  Button,
  Card,
  DateField,
  EmptyState,
  Heading,
  ListItem,
  Select,
  StatusLabel,
  Text,
  TextField,
  useToast,
} from '@/components/ui';
import { useAccountRights } from '@/features/accounts/rights';
import { DeleteButton } from '@/features/content/parts';
import { useClasses } from '@/features/setup/queries';
import { useWorkingBranch } from '@/features/setup/parts';
import { addDays, formatDate, todayIst } from '@/lib/dates';
import { toAppError } from '@/lib/errors';
import { matchesText } from '@/lib/search';
import {
  ENQUIRY_SOURCES,
  ENQUIRY_STATUSES,
  type Enquiry,
  type EnquiryStatus,
} from '@/services/enquiriesApi';

import { useCanHandleEnquiries, useDeleteEnquiry, useEnquiries, useSaveEnquiry } from './queries';
import { checkDraft, isDue, matchesFilter, type EnquiryDraft, type EnquiryFilter } from './schema';

/** Admin → Enquiries: prospective students, their follow-ups and admission. */
export function EnquiriesScreen() {
  const { t } = useTranslation();
  const allowed = useCanHandleEnquiries();
  const { branchId, isSuperAdmin } = useWorkingBranch();
  const list = useEnquiries(branchId, allowed);
  const [editing, setEditing] = useState<Enquiry | 'new' | null>(null);
  const [filter, setFilter] = useState<EnquiryFilter>('open');
  const [query, setQuery] = useState('');
  const today = todayIst();
  const all = useMemo(() => list.data ?? [], [list.data]);
  const count = (f: EnquiryFilter) => all.filter((row) => matchesFilter(row, f, today)).length;
  const rows = all.filter(
    (row) =>
      matchesFilter(row, filter, today) &&
      matchesText(query, [row.studentName, row.parentName, row.phone, row.className, row.notes]),
  );

  if (!allowed)
    return (
      <PageBody>
        <EmptyState icon={PhoneCall} message={t('enquiries.notAllowed')} />
      </PageBody>
    );

  return (
    <PageBody>
      <Heading>{t('enquiries.title')}</Heading>
      {editing ? (
        <EnquiryEditor
          enquiry={editing === 'new' ? null : editing}
          branchId={editing === 'new' ? branchId : editing.branchId}
          onDone={() => setEditing(null)}
        />
      ) : (
        <>
          <View className="flex-row flex-wrap gap-2">
            <Button
              label={t('enquiries.add')}
              icon={Plus}
              variant="secondary"
              disabled={!branchId}
              onPress={() => setEditing('new')}
            />
          </View>
          {isSuperAdmin && !branchId ? (
            <Text tone="secondary">{t('enquiries.pickBranchToAdd')}</Text>
          ) : null}
          <ListSearch
            value={query}
            onChangeText={setQuery}
            hint={t('enquiries.searchHint')}
            filter={
              <FilterButton
                title={t('enquiries.show')}
                resting="open"
                value={filter}
                onChange={setFilter}
                options={(['due', 'open', 'joined', 'lost', 'all'] as const).map((value) => ({
                  value,
                  label: t(`enquiries.filter.${value}`, { count: count(value) }),
                }))}
              />
            }
          />
          <QueryView
            pending={list.isPending}
            error={list.isError}
            onRetry={() => void list.refetch()}
          >
            {rows.length === 0 ? (
              <EmptyState
                icon={PhoneCall}
                message={t(all.length ? 'enquiries.noneHere' : 'enquiries.none')}
              />
            ) : (
              <Card padded={false} className="w-full max-w-reading gap-0">
                {rows.map((row, index) => (
                  <ListItem
                    key={row.id}
                    icon={PhoneCall}
                    title={row.studentName}
                    subtitle={[
                      row.className,
                      row.phone,
                      t(`enquiries.source.${row.source}`),
                      row.followUpOn && row.status !== 'joined' && row.status !== 'lost'
                        ? t(isDue(row, today) ? 'enquiries.followUpDue' : 'enquiries.followUpOn', {
                            date: formatDate(row.followUpOn),
                          })
                        : null,
                      branchId ? null : row.branchName,
                    ]
                      .filter(Boolean)
                      .join(' · ')}
                    subtitleLines={2}
                    right={<EnquiryStatusLabel status={row.status} />}
                    onPress={() => setEditing(row)}
                    className={index < rows.length - 1 ? 'border-b border-default' : undefined}
                  />
                ))}
              </Card>
            )}
          </QueryView>
        </>
      )}
    </PageBody>
  );
}

export function EnquiryStatusLabel({ status }: { status: EnquiryStatus }) {
  const { t } = useTranslation();
  const style = {
    new: 'pending',
    contacted: 'upcoming',
    trial: 'late',
    joined: 'approved',
    lost: 'cancelled',
  } as const;
  return <StatusLabel status={style[status]} label={t(`enquiries.status.${status}`)} />;
}

const draftOf = (row: Enquiry | null): EnquiryDraft => ({
  studentName: row?.studentName ?? '',
  parentName: row?.parentName ?? '',
  phone: row?.phone ?? '',
  email: row?.email ?? '',
  classId: row?.classId ?? '',
  schoolName: row?.schoolName ?? '',
  source: row?.source ?? '',
  status: row?.status ?? 'new',
  followUpOn: row?.followUpOn ?? (row ? '' : addDays(todayIst(), 1)),
  notes: row?.notes ?? '',
});

/** Add or change an enquiry; call, admit as a student, delete. */
export function EnquiryEditor({
  enquiry,
  branchId,
  onDone,
}: {
  enquiry: Enquiry | null;
  branchId: string | null;
  onDone: () => void;
}) {
  const { t } = useTranslation();
  const toast = useToast();
  const save = useSaveEnquiry();
  const remove = useDeleteEnquiry();
  const saveError = useSaveError(save.error);
  const rights = useAccountRights();
  const classes = useClasses(branchId ? [branchId] : []);
  const [draft, setDraft] = useState<EnquiryDraft>(() => draftOf(enquiry));
  const [errors, setErrors] = useState<Partial<Record<keyof EnquiryDraft, string>>>({});
  const set = <K extends keyof EnquiryDraft>(key: K, value: EnquiryDraft[K]) =>
    setDraft((now) => ({ ...now, [key]: value }));
  const open = draft.status === 'new' || draft.status === 'contacted' || draft.status === 'trial';
  const err = (key: keyof EnquiryDraft) => (errors[key] ? t(errors[key] as never) : undefined);
  const classOptions = (classes.data ?? [])
    .filter((c) => c.branchId === branchId && (c.isActive || c.id === draft.classId))
    .sort((a, b) => a.sortOrder - b.sortOrder || a.name.localeCompare(b.name))
    .map((c) => ({ value: c.id, label: c.name }));

  const submit = () => {
    const found = checkDraft(draft);
    setErrors(found);
    if (Object.keys(found).length > 0 || !branchId) return;
    save.mutate(
      {
        id: enquiry?.id ?? null,
        branchId,
        studentName: draft.studentName.trim(),
        parentName: draft.parentName.trim(),
        phone: draft.phone.trim(),
        email: draft.email.trim(),
        classId: draft.classId || null,
        schoolName: draft.schoolName.trim(),
        source: draft.source as Enquiry['source'],
        status: draft.status,
        followUpOn: open && draft.followUpOn ? draft.followUpOn : null,
        notes: draft.notes.trim(),
      },
      {
        onSuccess: () => {
          toast.show(t('enquiries.saved'), 'success');
          onDone();
        },
      },
    );
  };

  return (
    <Card className="w-full max-w-reading gap-4">
      <Text variant="heading">{enquiry ? enquiry.studentName : t('enquiries.add')}</Text>
      {enquiry?.convertedStudentName ? (
        <Text tone="secondary">
          {t('enquiries.joinedAs', { name: enquiry.convertedStudentName })}
        </Text>
      ) : null}
      {enquiry ? (
        <View className="flex-row flex-wrap gap-2">
          <Button
            label={t('enquiries.call')}
            accessibilityLabel={t('enquiries.callNumber', { phone: enquiry.phone })}
            icon={Phone}
            variant="secondary"
            onPress={() =>
              void Linking.openURL(`tel:${enquiry.phone.replace(/ /g, '')}`).catch(() => undefined)
            }
          />
          {rights.manage && enquiry.status !== 'joined' ? (
            <Button
              label={t('enquiries.admit')}
              icon={UserPlus}
              onPress={() =>
                router.push({
                  pathname: '/staff/students/admit',
                  params: { enquiry: enquiry.id },
                } as never)
              }
            />
          ) : null}
        </View>
      ) : null}
      <TextField
        label={t('enquiries.fields.studentName')}
        value={draft.studentName}
        onChangeText={(v) => set('studentName', v)}
        maxLength={120}
        error={err('studentName')}
      />
      <TextField
        label={t('enquiries.fields.parentName')}
        value={draft.parentName}
        onChangeText={(v) => set('parentName', v)}
        maxLength={120}
        error={err('parentName')}
      />
      <View className="gap-4 tablet:flex-row">
        <View className="tablet:flex-1">
          <TextField
            label={t('enquiries.fields.phone')}
            value={draft.phone}
            onChangeText={(v) => set('phone', v)}
            keyboardType="phone-pad"
            maxLength={20}
            error={err('phone')}
          />
        </View>
        <View className="tablet:flex-1">
          <TextField
            label={t('enquiries.fields.email')}
            value={draft.email}
            onChangeText={(v) => set('email', v)}
            keyboardType="email-address"
            autoCapitalize="none"
            maxLength={254}
            error={err('email')}
          />
        </View>
      </View>
      <View className="gap-4 tablet:flex-row">
        <View className="tablet:flex-1">
          <Select
            variant="field"
            label={t('enquiries.fields.class')}
            placeholder={t('enquiries.chooseClass')}
            options={classOptions}
            value={draft.classId}
            onChange={(v) => set('classId', v)}
          />
        </View>
        <View className="tablet:flex-1">
          <TextField
            label={t('enquiries.fields.school')}
            value={draft.schoolName}
            onChangeText={(v) => set('schoolName', v)}
            maxLength={120}
            error={err('schoolName')}
          />
        </View>
      </View>
      <Select
        variant="field"
        label={t('enquiries.fields.source')}
        placeholder={t('enquiries.chooseSource')}
        options={ENQUIRY_SOURCES.map((value) => ({
          value,
          label: t(`enquiries.source.${value}`),
        }))}
        value={draft.source}
        onChange={(v) => set('source', v)}
        error={err('source')}
      />
      <ChoiceChips
        label={t('enquiries.fields.status')}
        value={draft.status}
        onChange={(v) => set('status', v)}
        options={ENQUIRY_STATUSES.map((value) => ({
          value,
          label: t(`enquiries.status.${value}`),
        }))}
      />
      {open ? (
        <DateField
          label={t('enquiries.fields.followUp')}
          value={draft.followUpOn}
          onChange={(v) => set('followUpOn', v)}
          placeholder={t('enquiries.noFollowUp')}
          min={todayIst()}
          max={addDays(todayIst(), 365)}
          hint={t('enquiries.followUpHint')}
        />
      ) : null}
      <TextField
        label={t('enquiries.fields.notes')}
        value={draft.notes}
        onChangeText={(v) => set('notes', v)}
        multiline
        maxLength={2000}
        error={err('notes')}
      />
      {saveError ? (
        <Text tone="error" accessibilityRole="alert">
          {saveError}
        </Text>
      ) : null}
      <View className="flex-row flex-wrap gap-2">
        <Button label={t('enquiries.save')} loading={save.isPending} onPress={submit} />
        <Button
          label={t('fees.form.cancel')}
          variant="ghost"
          disabled={save.isPending}
          onPress={onDone}
        />
      </View>
      {enquiry ? (
        <DeleteButton
          label={t('content.delete')}
          question={t('enquiries.deleteConfirm', { name: enquiry.studentName })}
          deleting={remove.isPending}
          onDelete={() =>
            remove.mutate(enquiry.id, {
              onSuccess: () => {
                toast.show(t('content.deleted'));
                onDone();
              },
              onError: (error) => toast.show(t(toAppError(error).messageKey), 'error'),
            })
          }
        />
      ) : null}
    </Card>
  );
}
