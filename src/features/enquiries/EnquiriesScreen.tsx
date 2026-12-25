import { router } from 'expo-router';
import {
  Check,
  ChevronLeft,
  GraduationCap,
  Phone,
  PhoneCall,
  Plus,
  Star,
  UserPlus,
  Users,
} from 'lucide-react-native';
import { useMemo, useState } from 'react';
import type { TFunction } from 'i18next';
import { useTranslation } from 'react-i18next';
import { Linking, ScrollView, View } from 'react-native';

import { ChoiceChips, PageBody, QueryView } from '@/components/editor';
import { FilterButton } from '@/components/filterButton';
import { useSaveError } from '@/components/formFields';
import { ListSearch } from '@/components/listSearch';
import {
  Avatar,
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
import { Fab, StickyBar, SubHeader } from '@/features/setup/manage';
import { useWorkingBranch } from '@/features/setup/parts';
import { StatRow, type Stat } from '@/features/setup/stats';
import { addDays, formatDate, formatDayShort, istDate, todayIst } from '@/lib/dates';
import { toAppError } from '@/lib/errors';
import { matchesText } from '@/lib/search';
import { useBreakpoint } from '@/lib/useBreakpoint';
import {
  ENQUIRY_SOURCES,
  ENQUIRY_STATUSES,
  type Enquiry,
  type EnquiryStatus,
} from '@/services/enquiriesApi';

import { useCanHandleEnquiries, useDeleteEnquiry, useEnquiries, useSaveEnquiry } from './queries';
import { checkDraft, isDue, matchesFilter, type EnquiryDraft, type EnquiryFilter } from './schema';

/**
 * Office staff → Enquiries: prospective students, their follow-ups and
 * admission (canvas A-Enquiries, W-A-Enquiries). Phones: three stat cards,
 * a list and the add button; wide: four tinted stats and a board with a
 * column per status. Opening one shows it in place (A-EnquiryDetail).
 */
export function EnquiriesScreen() {
  const { t } = useTranslation();
  const wide = useBreakpoint() !== 'phone';
  const allowed = useCanHandleEnquiries();
  const { branchId, isSuperAdmin } = useWorkingBranch();
  const list = useEnquiries(branchId, allowed);
  const [editing, setEditing] = useState<Enquiry | 'new' | null>(null);
  const [filter, setFilter] = useState<EnquiryFilter>('open');
  const [query, setQuery] = useState('');
  const today = todayIst();
  const all = useMemo(() => list.data ?? [], [list.data]);
  const count = (f: EnquiryFilter) => all.filter((row) => matchesFilter(row, f, today)).length;
  const found = all.filter((row) =>
    matchesText(query, [row.studentName, row.parentName, row.phone, row.className, row.notes]),
  );
  const rows = found.filter((row) => matchesFilter(row, filter, today));
  const month = today.slice(0, 7);
  const thisMonth = all.filter((row) => istDate(row.createdAt).startsWith(month)).length;
  const joined = count('joined');
  const sources = ENQUIRY_SOURCES.map(
    (source) => [source, all.filter((row) => row.source === source).length] as const,
  ).sort((a, b) => b[1] - a[1]);
  const top = sources[0] && sources[0][1] > 0 ? sources[0] : null;

  if (!allowed)
    return (
      <PageBody>
        <EmptyState icon={PhoneCall} message={t('enquiries.notAllowed')} />
      </PageBody>
    );

  if (editing) {
    return (
      <EnquiryEditor
        enquiry={editing === 'new' ? null : editing}
        branchId={editing === 'new' ? branchId : editing.branchId}
        onDone={() => setEditing(null)}
      />
    );
  }

  const stats: Stat[] = [
    {
      key: 'due',
      value: String(count('due')),
      label: t('enquiries.stats.due'),
      icon: Phone,
      tone: 'b',
    },
    {
      key: 'month',
      value: String(thisMonth),
      label: t('enquiries.stats.month'),
      icon: Users,
      tone: 'y',
    },
    {
      key: 'joined',
      value: String(joined),
      label: t('enquiries.stats.joined'),
      caption: all.length
        ? t('enquiries.stats.joinedShare', { percent: Math.round((joined / all.length) * 100) })
        : undefined,
      icon: GraduationCap,
      tone: 'g',
    },
    ...(wide
      ? [
          {
            key: 'source',
            value: top ? t(`enquiries.source.${top[0]}`) : '–',
            label: t('enquiries.stats.topSource'),
            caption: top
              ? t('enquiries.stats.topShare', { count: top[1], total: all.length })
              : undefined,
            icon: Star,
            tone: 'p' as const,
          },
        ]
      : []),
  ];

  const search = (
    <ListSearch
      value={query}
      onChangeText={setQuery}
      hint={t('enquiries.searchHint')}
      filter={
        wide ? undefined : (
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
        )
      }
    />
  );

  return (
    <View className="flex-1">
      <ScrollView contentContainerClassName="w-full max-w-content self-center gap-3 px-4 pb-24 pt-2 tablet:gap-4.5 tablet:px-8 tablet:pb-10">
        {wide ? (
          <View className="flex-row items-center gap-2.5">
            <View className="flex-1">{search}</View>
            <Button
              label={t('enquiries.add')}
              icon={Plus}
              disabled={!branchId}
              onPress={() => setEditing('new')}
            />
          </View>
        ) : null}
        {isSuperAdmin && !branchId ? (
          <Text tone="secondary">{t('enquiries.pickBranchToAdd')}</Text>
        ) : null}
        <StatRow stats={stats} wide={wide} />
        {wide ? null : search}
        <QueryView
          pending={list.isPending}
          error={list.isError}
          onRetry={() => void list.refetch()}
        >
          {all.length === 0 ? (
            <EmptyState icon={PhoneCall} message={t('enquiries.none')} />
          ) : wide ? (
            <EnquiryBoard rows={found} today={today} onOpen={setEditing} />
          ) : rows.length === 0 ? (
            <EmptyState icon={PhoneCall} message={t('enquiries.noneHere')} />
          ) : (
            <Card padded={false}>
              {rows.map((row, index) => (
                <ListItem
                  key={row.id}
                  left={<Avatar name={row.studentName} size="sm" tone="soft" />}
                  title={row.studentName}
                  subtitle={enquiryLine(row, branchId === null, t)}
                  right={<EnquiryState row={row} today={today} />}
                  divider={index > 0}
                  onPress={() => setEditing(row)}
                />
              ))}
            </Card>
          )}
        </QueryView>
      </ScrollView>
      {wide || !branchId ? null : (
        <Fab label={t('enquiries.add')} onPress={() => setEditing('new')} />
      )}
    </View>
  );
}

/** "Class 9 · Walk-in 12 Dec" (canvas row subtitle). */
function enquiryLine(row: Enquiry, withBranch: boolean, t: TFunction): string {
  return [
    row.className,
    `${t(`enquiries.source.${row.source}`)} ${formatDate(istDate(row.createdAt))}`,
    withBranch ? row.branchName : null,
  ]
    .filter(Boolean)
    .join(' · ');
}

/** Canvas row status: follow up today (amber), a later follow-up (blue), or the status. */
function EnquiryState({ row, today }: { row: Enquiry; today: string }) {
  const { t } = useTranslation();
  const open = row.status !== 'joined' && row.status !== 'lost';
  if (open && row.followUpOn && isDue(row, today)) {
    return <StatusLabel status="pending" label={t('enquiries.followUpToday')} />;
  }
  if (open && row.followUpOn) {
    return (
      <StatusLabel
        status="upcoming"
        label={t('enquiries.followUpShort', { date: formatDayShort(row.followUpOn) })}
      />
    );
  }
  return <EnquiryStatusLabel status={row.status} />;
}

/** Canvas W-A-Enquiries board: a column per status (moving a card is done in its form). */
function EnquiryBoard({
  rows,
  today,
  onOpen,
}: {
  rows: readonly Enquiry[];
  today: string;
  onOpen: (row: Enquiry) => void;
}) {
  const { t } = useTranslation();
  return (
    <ScrollView horizontal contentContainerClassName="min-w-full gap-3.5">
      {ENQUIRY_STATUSES.map((status) => {
        const inColumn = rows.filter((row) => row.status === status);
        return (
          <View key={status} className="w-64 flex-1 gap-2 rounded-card bg-subtle p-2.5">
            <View className="flex-row items-center justify-between px-1.5 py-1">
              <Text variant="label">{t(`enquiries.status.${status}`)}</Text>
              <Text variant="caption" tone="muted" numeric>
                {String(inColumn.length)}
              </Text>
            </View>
            {inColumn.map((row) => (
              <Card key={row.id} padded={false} onPress={() => onOpen(row)} className="gap-1 p-3">
                <Text variant="label" numberOfLines={1}>
                  {row.studentName}
                </Text>
                <Text variant="caption" tone="muted" numberOfLines={1}>
                  {enquiryLine(row, false, t)}
                </Text>
                <EnquiryState row={row} today={today} />
              </Card>
            ))}
          </View>
        );
      })}
    </ScrollView>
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

  const wide = useBreakpoint() !== 'phone';
  const title = enquiry ? enquiry.studentName : t('enquiries.add');
  const subtitle = enquiry
    ? [t('enquiries.detailSub'), enquiry.className].filter(Boolean).join(' · ')
    : undefined;
  const actions = (
    <>
      <Button
        label={t('fees.form.cancel')}
        variant="ghost"
        disabled={save.isPending}
        onPress={onDone}
      />
      <Button
        label={t('enquiries.save')}
        icon={Check}
        loading={save.isPending}
        className={wide ? undefined : 'flex-1'}
        onPress={submit}
      />
    </>
  );
  const body = (
    <>
      {enquiry?.convertedStudentName ? (
        <Text tone="secondary">
          {t('enquiries.joinedAs', { name: enquiry.convertedStudentName })}
        </Text>
      ) : null}
      {enquiry ? (
        // Canvas A-EnquiryDetail: Call and Admit side by side.
        <View className="flex-row gap-3">
          <Button
            label={t('enquiries.call')}
            accessibilityLabel={t('enquiries.callNumber', { phone: enquiry.phone })}
            icon={Phone}
            className="flex-1"
            onPress={() =>
              void Linking.openURL(`tel:${enquiry.phone.replace(/ /g, '')}`).catch(() => undefined)
            }
          />
          {rights.manage && enquiry.status !== 'joined' ? (
            <Button
              label={t('enquiries.admitShort')}
              accessibilityLabel={t('enquiries.admit')}
              icon={UserPlus}
              variant="outline"
              className="flex-1"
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
    </>
  );

  if (wide) {
    return (
      <ScrollView contentContainerClassName="w-full max-w-content self-center gap-4.5 px-8 pb-10 pt-2">
        <Card className="w-full max-w-reading gap-4">
          <View>
            <Heading variant="heading">{title}</Heading>
            {subtitle ? (
              <Text variant="small" tone="muted">
                {subtitle}
              </Text>
            ) : null}
          </View>
          {body}
          <View className="flex-row gap-2">{actions}</View>
        </Card>
      </ScrollView>
    );
  }
  return (
    <View className="flex-1">
      <SubHeader
        title={title}
        subtitle={subtitle}
        icon={ChevronLeft}
        backLabel={t('setup.manage.back')}
        onBack={onDone}
      />
      <ScrollView
        keyboardShouldPersistTaps="handled"
        contentContainerClassName="w-full gap-3 px-4 pb-7 pt-2"
      >
        {body}
      </ScrollView>
      <StickyBar>{actions}</StickyBar>
    </View>
  );
}
