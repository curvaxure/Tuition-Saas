import { router } from 'expo-router';
import {
  ChevronLeft,
  ChevronRight,
  GraduationCap,
  MessageSquareText,
  Pencil,
  Phone,
  Plus,
  Trash2,
  UserPlus,
  UserRound,
} from 'lucide-react-native';
import { useState, type ReactNode } from 'react';
import { useTranslation } from 'react-i18next';
import { Linking, Pressable, ScrollView, View } from 'react-native';

import { useStaffRights } from '@/features/auth/useStaffRights';
import { Dialog } from '@/components/Dialog';
import { ChoiceChips } from '@/components/editor';
import {
  Avatar,
  Button,
  Card,
  DateField,
  Heading,
  Icon,
  IconTile,
  ListItem,
  Select,
  Text,
  TextField,
  useToast,
} from '@/components/ui';
import { useAccountRights } from '@/features/accounts/rights';
import { useSession } from '@/features/auth/SessionProvider';
import { Eyebrow } from '@/features/office';
import { SubHeader } from '@/features/setup/manage';
import { addDays, formatDate, todayIst } from '@/lib/dates';
import { toAppError } from '@/lib/errors';
import { useBreakpoint } from '@/lib/useBreakpoint';
import {
  ENQUIRY_SOURCES,
  ENQUIRY_STATUSES,
  type Enquiry,
  type EnquiryInput,
} from '@/services/enquiriesApi';

import { useDeleteEnquiry, useSaveEnquiry } from './queries';

/** One note line: "12 Dec 2026, Priya K: Asked about a trial class". */
const NOTE_LINE = /^(\d{1,2} [A-Za-z]{3}(?: \d{4})?)(?:, ([^:]{1,80}))?: (.+)$/;

export interface NoteRow {
  text: string;
  /** "12 Dec 2026 · Priya K"; null for older free text. */
  meta: string | null;
}

/** The enquiry's notes as rows, newest first (one line each). */
export function noteRows(notes: string | null): NoteRow[] {
  return (notes ?? '')
    .split('\n')
    .map((line) => line.trim())
    .filter(Boolean)
    .map((line) => {
      const match = NOTE_LINE.exec(line);
      return match
        ? { text: match[3] ?? '', meta: [match[1], match[2]].filter(Boolean).join(' · ') }
        : { text: line, meta: null };
    });
}

/** Puts a dated note on top of the notes (kept under the 2,000 character limit). */
export function addNote(notes: string | null, text: string, day: string, by: string): string {
  const who = by.replace(/[:\n]/g, ' ').trim();
  const line = `${formatDate(day)}${who ? `, ${who}` : ''}: ${text.replace(/\s+/g, ' ').trim()}`;
  return [line, notes ?? ''].filter(Boolean).join('\n').slice(0, 2000);
}

const toInput = (row: Enquiry): EnquiryInput => ({
  id: row.id,
  branchId: row.branchId,
  studentName: row.studentName,
  parentName: row.parentName ?? '',
  phone: row.phone,
  email: row.email ?? '',
  classId: row.classId,
  schoolName: row.schoolName ?? '',
  source: row.source,
  status: row.status,
  followUpOn: row.followUpOn,
  notes: row.notes ?? '',
});

/**
 * An enquiry opened in place (canvas A-EnquiryDetail, W-A-EnquiryDetail):
 * Call and Admit, status chips, follow-up date and source, parent and what
 * they want, the notes with "Add a note", Edit details and Delete. Every
 * change here saves at once. Phones: its own screen with a back arrow;
 * wide: the person card, a Status card and a Notes card beside the list
 * (`list`).
 */
export function EnquiryDetail({
  enquiry,
  list,
  onBack,
  onEdit,
  onNew,
}: {
  enquiry: Enquiry;
  /** Wide: the enquiries list shown to the left. */
  list?: ReactNode;
  onBack: () => void;
  /** Edit details; left out for office staff with Enquiries at View (read only). */
  onEdit?: () => void;
  /** Wide: New enquiry (canvas top right). */
  onNew?: () => void;
}) {
  const { t } = useTranslation();
  const wide = useBreakpoint() !== 'phone';
  const toast = useToast();
  const rights = useAccountRights('students');
  // Deleting needs Enquiries at Full (M5 levels: Full adds delete).
  const canDelete = useStaffRights('enquiries').full;
  const readOnly = onEdit === undefined;
  const { state } = useSession();
  const me = state.status === 'signedIn' ? (state.user.profile.fullName ?? '') : '';
  const save = useSaveEnquiry();
  const remove = useDeleteEnquiry();
  const [note, setNote] = useState('');
  const [asking, setAsking] = useState(false);
  const open =
    enquiry.status === 'new' || enquiry.status === 'contacted' || enquiry.status === 'trial';
  const notes = noteRows(enquiry.notes);
  const subtitle = [t('enquiries.detailSub'), enquiry.className].filter(Boolean).join(' · ');

  const change = (patch: Partial<EnquiryInput>, done?: string) =>
    save.mutate(
      { ...toInput(enquiry), ...patch },
      {
        onSuccess: () => {
          if (done) toast.show(done, 'success');
        },
        onError: (error) => toast.show(t(toAppError(error).messageKey), 'error'),
      },
    );

  const onAddNote = () => {
    const text = note.trim();
    if (!text) return;
    change({ notes: addNote(enquiry.notes, text, todayIst(), me) }, t('enquiries.noteAdded'));
    setNote('');
  };

  const call = (
    <Button
      label={t('enquiries.call')}
      accessibilityLabel={t('enquiries.callNumber', { phone: enquiry.phone })}
      icon={Phone}
      variant={wide ? 'outline' : 'primary'}
      className={wide ? undefined : 'flex-1'}
      onPress={() =>
        void Linking.openURL(`tel:${enquiry.phone.replace(/ /g, '')}`).catch(() => undefined)
      }
    />
  );
  const admit =
    rights.manage && enquiry.status !== 'joined' ? (
      <Button
        label={t('enquiries.admitShort')}
        accessibilityLabel={t('enquiries.admit')}
        icon={UserPlus}
        variant={wide ? 'primary' : 'outline'}
        className={wide ? undefined : 'flex-1'}
        onPress={() =>
          router.push({ pathname: '/staff/students/admit', params: { enquiry: enquiry.id } })
        }
      />
    ) : null;

  const status = readOnly ? (
    <Text>{t(`enquiries.status.${enquiry.status}`)}</Text>
  ) : (
    <ChoiceChips
      label={t('enquiries.fields.status')}
      value={enquiry.status}
      onChange={(value) =>
        change(
          {
            status: value,
            // A closed enquiry has no follow-up (as in the form).
            followUpOn: value === 'joined' || value === 'lost' ? null : enquiry.followUpOn,
          },
          t('enquiries.saved'),
        )
      }
      options={ENQUIRY_STATUSES.map((value) => ({
        value,
        label: t(`enquiries.status.${value}`),
      }))}
    />
  );
  const followAndSource = readOnly ? (
    <View className="flex-row gap-3">
      <View className="min-w-0 flex-1 gap-1">
        <Text variant="label" tone="secondary">
          {t('enquiries.fields.followUp')}
        </Text>
        <Text>
          {open && enquiry.followUpOn ? formatDate(enquiry.followUpOn) : t('enquiries.noFollowUp')}
        </Text>
      </View>
      <View className="min-w-0 flex-1 gap-1">
        <Text variant="label" tone="secondary">
          {t('enquiries.fields.source')}
        </Text>
        <Text>{t(`enquiries.source.${enquiry.source}`)}</Text>
      </View>
    </View>
  ) : (
    <View className="flex-row gap-3">
      <View className="min-w-0 flex-1">
        <DateField
          label={t('enquiries.fields.followUp')}
          value={open ? (enquiry.followUpOn ?? '') : ''}
          onChange={(value) => change({ followUpOn: value || null }, t('enquiries.saved'))}
          placeholder={t('enquiries.noFollowUp')}
          min={todayIst()}
          max={addDays(todayIst(), 365)}
          disabled={!open}
        />
      </View>
      <View className="min-w-0 flex-1">
        <Select
          variant="field"
          label={t('enquiries.fields.source')}
          options={ENQUIRY_SOURCES.map((value) => ({
            value,
            label: t(`enquiries.source.${value}`),
          }))}
          value={enquiry.source}
          onChange={(value) =>
            change({ source: value as EnquiryInput['source'] }, t('enquiries.saved'))
          }
        />
      </View>
    </View>
  );
  const noteList =
    notes.length > 0
      ? notes.map((row, index) => (
          <ListItem
            key={`${index}-${row.text}`}
            left={<IconTile icon={MessageSquareText} tone="n" />}
            title={row.text}
            subtitle={row.meta ?? undefined}
            divider={index > 0}
          />
        ))
      : null;
  const noteInput = readOnly ? null : (
    <TextField
      label={t('enquiries.addNote')}
      placeholder={t('enquiries.notePlaceholder')}
      value={note}
      onChangeText={setNote}
      maxLength={300}
      onSubmitEditing={onAddNote}
      returnKeyType="done"
      right={
        <Button
          label={t('enquiries.addNoteButton')}
          variant="ghost"
          size="sm"
          disabled={!note.trim() || save.isPending}
          onPress={onAddNote}
        />
      }
    />
  );
  const confirm = (
    <Dialog
      visible={asking}
      alert
      title={t('enquiries.deleteTitle')}
      body={t('enquiries.deleteBody', { name: enquiry.studentName })}
      onClose={() => setAsking(false)}
      actions={
        <>
          <Button
            label={t('enquiries.keep')}
            variant="outline"
            className={wide ? undefined : 'flex-1'}
            disabled={remove.isPending}
            onPress={() => setAsking(false)}
          />
          <Button
            label={t('content.delete')}
            variant="destructive"
            className={wide ? undefined : 'flex-1'}
            loading={remove.isPending}
            onPress={() =>
              remove.mutate(enquiry.id, {
                onSuccess: () => {
                  setAsking(false);
                  toast.show(t('content.deleted'));
                  onBack();
                },
                onError: (error) => toast.show(t(toAppError(error).messageKey), 'error'),
              })
            }
          />
        </>
      }
    />
  );

  if (wide) {
    return (
      <ScrollView contentContainerClassName="w-full max-w-content self-center gap-4.5 px-8 pb-10 pt-3.5">
        <View className="flex-row items-center justify-between gap-2.5">
          <Button
            label={t('enquiries.allEnquiries')}
            icon={ChevronLeft}
            variant="ghost"
            onPress={onBack}
          />
          <View className="flex-row gap-2.5">
            {onEdit ? (
              <Button
                label={t('enquiries.editDetails')}
                icon={Pencil}
                variant="outline"
                onPress={onEdit}
              />
            ) : null}
            {onNew ? <Button label={t('enquiries.add')} icon={Plus} onPress={onNew} /> : null}
          </View>
        </View>
        <View className="flex-row items-start gap-4.5">
          {list ? <View className="w-console-list">{list}</View> : null}
          <View className="min-w-0 flex-1 gap-4">
            <Card className="flex-row items-center gap-3.5">
              <Avatar name={enquiry.studentName} size="lg" />
              <View className="min-w-0 flex-1">
                <Heading variant="heading" numberOfLines={1}>
                  {enquiry.studentName}
                </Heading>
                <Text variant="small" tone="muted" numberOfLines={2}>
                  {[
                    enquiry.className,
                    enquiry.schoolName,
                    enquiry.parentName
                      ? t('enquiries.parentLine', {
                          name: enquiry.parentName,
                          phone: enquiry.phone,
                        })
                      : enquiry.phone,
                  ]
                    .filter(Boolean)
                    .join(' · ')}
                </Text>
              </View>
              {call}
              {admit}
            </Card>
            <Card className="gap-3.5">
              <Heading variant="heading">{t('enquiries.fields.status')}</Heading>
              {status}
              {followAndSource}
            </Card>
            <Card className="gap-3.5">
              <View className="flex-row items-center justify-between gap-2">
                <Heading variant="heading">{t('enquiries.fields.notes')}</Heading>
                {canDelete ? (
                  <Pressable
                    accessibilityRole="button"
                    hitSlop={10}
                    onPress={() => setAsking(true)}
                    className="hover:opacity-80 active:opacity-70"
                  >
                    <Text variant="label" tone="error">
                      {t('enquiries.delete')}
                    </Text>
                  </Pressable>
                ) : null}
              </View>
              {noteList ? <View>{noteList}</View> : null}
              {noteInput}
            </Card>
          </View>
        </View>
        {confirm}
      </ScrollView>
    );
  }

  return (
    <View className="flex-1">
      <SubHeader
        title={enquiry.studentName}
        subtitle={subtitle}
        icon={ChevronLeft}
        backLabel={t('setup.manage.back')}
        onBack={onBack}
      />
      <ScrollView
        keyboardShouldPersistTaps="handled"
        contentContainerClassName="w-full gap-3 px-4 pb-7 pt-2"
      >
        <View className="flex-row gap-3">
          {call}
          {admit}
        </View>
        <View className="gap-1.5">
          <Text variant="label" tone="secondary">
            {t('enquiries.fields.status')}
          </Text>
          {status}
        </View>
        {followAndSource}
        <Card padded={false}>
          <ListItem
            left={<IconTile icon={UserRound} tone="n" />}
            title={t('enquiries.parent')}
            subtitle={[enquiry.parentName, enquiry.phone].filter(Boolean).join(' · ')}
          />
          <ListItem
            left={<IconTile icon={GraduationCap} tone="y" />}
            title={t('enquiries.wants')}
            subtitle={
              [enquiry.className, enquiry.schoolName].filter(Boolean).join(' · ') ||
              t('enquiries.notSaid')
            }
            divider
          />
        </Card>
        <Eyebrow>{t('enquiries.fields.notes')}</Eyebrow>
        {noteList ? <Card padded={false}>{noteList}</Card> : null}
        {noteInput}
        {onEdit ? (
          <Card padded={false}>
            <ListItem
              left={<IconTile icon={Pencil} tone="n" />}
              title={t('enquiries.editDetails')}
              subtitle={t('enquiries.editDetailsSub')}
              right={<Icon icon={ChevronRight} tone="muted" />}
              onPress={onEdit}
            />
            {canDelete ? (
              <ListItem
                left={<IconTile icon={Trash2} tone="r" />}
                title={t('enquiries.delete')}
                subtitle={t('enquiries.deleteSub')}
                right={<Icon icon={ChevronRight} tone="muted" />}
                onPress={() => setAsking(true)}
                divider
              />
            ) : null}
          </Card>
        ) : null}
      </ScrollView>
      {confirm}
    </View>
  );
}
