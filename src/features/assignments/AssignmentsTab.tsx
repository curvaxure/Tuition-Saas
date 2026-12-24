import { zodResolver } from '@hookform/resolvers/zod';
import type { TFunction } from 'i18next';
import { router } from 'expo-router';
import { ClipboardList, FileText, Plus, X } from 'lucide-react-native';
import { useState } from 'react';
import { Controller, useForm, useWatch } from 'react-hook-form';
import { useTranslation } from 'react-i18next';
import { View } from 'react-native';
import type { z } from 'zod';

import { ChoiceChips, EditorCard, QueryView } from '@/components/editor';
import { FilterButton } from '@/components/filterButton';
import { ListSearch } from '@/components/listSearch';
import { FileUploader } from '@/components/files/FileUploader';
import { FormDateField, FormSelect, FormTextField, useSaveError } from '@/components/formFields';
import { Button, Card, EmptyState, ListItem, StatusLabel, Text, useToast } from '@/components/ui';
import { DeleteButton } from '@/features/content/parts';
import type { ContentSection } from '@/features/content/ContentHomeScreen';
import { CONTENT_FOLDER } from '@/features/content/ContentHomeScreen';
import {
  addDays,
  formatDate,
  formatIstTime,
  istClock,
  istDate,
  istInstant,
  todayIst,
} from '@/lib/dates';
import { toAppError } from '@/lib/errors';
import { formatBytes } from '@/lib/files';
import { matchesText } from '@/lib/search';
import type { AssignmentRow } from '@/services/assignmentsApi';

import { useAssignments, useDeleteAssignment, useSaveAssignment } from './queries';
import {
  assignmentSchema,
  DUE_TIMES,
  formatMarks,
  LATE_RULES,
  type AssignmentForm,
  type LateRule,
} from './schema';

interface Target {
  branchId: string;
  batchId: string;
  subjectId: string;
}

/** "12 Dec 2026, 9:00 pm" (IST), for "Due …". */
export function dueWhen(dueAt: string): string {
  return `${formatDate(istDate(dueAt))}, ${formatIstTime(dueAt)}`;
}

/** True once no more turn-ins are taken. */
export function isClosed(row: Pick<AssignmentRow, 'closesAt'>, now = Date.now()): boolean {
  return row.closesAt !== null && now > Date.parse(row.closesAt);
}

/** "Closes 19 Dec 2026, 8:00 pm", "No late turn-ins" or null (late any time). */
export function closeNote(
  row: Pick<AssignmentRow, 'dueAt' | 'closesAt'>,
  t: TFunction,
): string | null {
  if (!row.closesAt) return null;
  if (Date.parse(row.closesAt) <= Date.parse(row.dueAt)) return t('assignments.lateRule.noneNote');
  return t('assignments.lateRule.closesNote', { when: dueWhen(row.closesAt) });
}

/** A student's own status on an assignment. */
export function MyStatus({
  row,
}: {
  row: Pick<AssignmentRow, 'mySubmittedAt' | 'myMarks' | 'maxMarks' | 'dueAt' | 'closesAt'>;
}) {
  const { t } = useTranslation();
  if (row.myMarks !== null)
    return (
      <StatusLabel
        status="approved"
        label={t('assignments.status.graded', {
          marks: formatMarks(row.myMarks),
          max: row.maxMarks,
        })}
      />
    );
  if (row.mySubmittedAt)
    return row.mySubmittedAt > row.dueAt ? (
      <StatusLabel status="late" label={t('assignments.status.submittedLate')} />
    ) : (
      <StatusLabel status="marked" label={t('assignments.status.submitted')} />
    );
  return (
    <StatusLabel
      status="notSubmitted"
      label={isClosed(row) ? t('assignments.status.closed') : t('assignments.status.notSubmitted')}
    />
  );
}

/** The Assignments tab of a subject page: list, and for posters add and change. */
export function AssignmentsTab({
  section,
  target,
  canPost,
}: {
  section: ContentSection;
  target: Target | null;
  canPost: boolean;
}) {
  const { t } = useTranslation();
  const list = useAssignments(target?.batchId ?? '', target?.subjectId ?? '');
  const [editing, setEditing] = useState<AssignmentRow | 'new' | null>(null);
  const [query, setQuery] = useState('');
  const [show, setShow] = useState<'all' | 'pending'>('all');
  const all = list.data ?? [];
  // "Pending": staff see answers still to grade; students what they have not handed in.
  const pending = (row: AssignmentRow) =>
    section === 'student' ? row.mySubmittedAt === null : (row.submitted ?? 0) > (row.graded ?? 0);
  const rows = all.filter(
    (row) =>
      (show === 'all' || pending(row)) &&
      matchesText(query, [row.title, row.instructions, row.fileName, row.authorName]),
  );
  const open = (id: string) =>
    router.push({
      pathname: `/${section}/${CONTENT_FOLDER[section]}/assignment/[id]`,
      params: { id },
    } as never);

  return (
    <View className="w-full gap-3">
      {canPost && editing === null ? (
        <View className="flex-row">
          <Button
            label={t('assignments.add')}
            icon={Plus}
            variant="secondary"
            onPress={() => setEditing('new')}
          />
        </View>
      ) : null}
      {editing && target ? (
        <AssignmentEditor
          key={editing === 'new' ? 'new' : editing.id}
          target={target}
          row={editing === 'new' ? null : editing}
          onDone={() => setEditing(null)}
        />
      ) : null}
      {all.length > 1 ? (
        <ListSearch
          value={query}
          onChangeText={setQuery}
          hint={t('assignments.searchHint')}
          filter={
            <FilterButton
              title={t('assignments.show')}
              value={show}
              onChange={setShow}
              options={[
                { value: 'all' as const, label: t('common.all') },
                {
                  value: 'pending' as const,
                  label: t(
                    section === 'student' ? 'assignments.notHandedIn' : 'assignments.needsGrading',
                  ),
                },
              ]}
            />
          }
        />
      ) : null}
      <QueryView pending={list.isPending} error={list.isError} onRetry={() => void list.refetch()}>
        {rows.length === 0 ? (
          <EmptyState
            icon={ClipboardList}
            message={t(all.length ? 'common.noMatch' : 'assignments.none')}
          />
        ) : (
          <Card padded={false} className="w-full max-w-reading gap-0">
            {rows.map((row, index) => (
              <View
                key={row.id}
                className={index < rows.length - 1 ? 'border-b border-default' : undefined}
              >
                <ListItem
                  icon={ClipboardList}
                  title={row.title}
                  subtitle={
                    section === 'student'
                      ? t('assignments.due', { when: dueWhen(row.dueAt) })
                      : `${t('assignments.due', { when: dueWhen(row.dueAt) })} · ${t(
                          'assignments.counts',
                          {
                            submitted: row.submitted ?? 0,
                            students: row.students ?? 0,
                            graded: row.graded ?? 0,
                          },
                        )}`
                  }
                  subtitleLines={2}
                  right={section === 'student' ? <MyStatus row={row} /> : undefined}
                  onPress={() => open(row.id)}
                />
                {row.canEdit && section !== 'student' ? (
                  <View className="flex-row px-4 pb-3">
                    <Button
                      label={t('assignments.edit')}
                      variant="ghost"
                      onPress={() => setEditing(row)}
                    />
                  </View>
                ) : null}
              </View>
            ))}
          </Card>
        )}
      </QueryView>
    </View>
  );
}

/** The late rule an assignment was saved with. */
function lateRuleOf(row: Pick<AssignmentRow, 'dueAt' | 'closesAt'> | null): LateRule {
  if (!row?.closesAt) return 'allowed';
  return Date.parse(row.closesAt) <= Date.parse(row.dueAt) ? 'none' : 'until';
}

/** Set or change an assignment. */
export function AssignmentEditor({
  target,
  row,
  onDone,
}: {
  target: Target;
  /** Null sets a new one. */
  row: Pick<
    AssignmentRow,
    | 'id'
    | 'title'
    | 'instructions'
    | 'dueAt'
    | 'closesAt'
    | 'maxMarks'
    | 'fileId'
    | 'fileName'
    | 'fileSize'
  > | null;
  onDone: () => void;
}) {
  const { t } = useTranslation();
  const toast = useToast();
  const save = useSaveAssignment();
  const remove = useDeleteAssignment();
  const saveError = useSaveError(save.error);
  const [file, setFile] = useState<{ id: string; name: string; size: number } | null>(
    row?.fileId ? { id: row.fileId, name: row.fileName ?? '', size: row.fileSize ?? 0 } : null,
  );
  const { control, handleSubmit } = useForm<
    AssignmentForm,
    unknown,
    z.output<typeof assignmentSchema>
  >({
    resolver: zodResolver(assignmentSchema),
    defaultValues: {
      title: row?.title ?? '',
      instructions: row?.instructions ?? '',
      dueOn: row ? istDate(row.dueAt) : addDays(todayIst(), 7),
      dueTime: row ? istClock(row.dueAt) : '20:00',
      maxMarks: row ? String(row.maxMarks) : '10',
      late: lateRuleOf(row),
      closesOn: row?.closesAt
        ? istDate(row.closesAt)
        : addDays(row ? istDate(row.dueAt) : todayIst(), row ? 7 : 14),
    },
  });
  const late = useWatch({ control, name: 'late' });

  const times = DUE_TIMES.includes(row ? istClock(row.dueAt) : '20:00')
    ? DUE_TIMES
    : [...DUE_TIMES, istClock(row?.dueAt ?? '')].sort();

  const onSave = handleSubmit((values) =>
    save.mutate(
      {
        id: row?.id ?? null,
        ...target,
        title: values.title,
        instructions: values.instructions,
        dueAt: istInstant(values.dueOn, values.dueTime),
        closesAt:
          values.late === 'allowed'
            ? null
            : istInstant(values.late === 'none' ? values.dueOn : values.closesOn, values.dueTime),
        maxMarks: Number(values.maxMarks),
        fileId: file?.id ?? null,
      },
      {
        onSuccess: () => {
          toast.show(row ? t('assignments.saved') : t('assignments.posted'), 'success');
          onDone();
        },
      },
    ),
  );

  return (
    <EditorCard
      title={row ? t('assignments.editTitle') : t('assignments.newTitle')}
      onSave={() => void onSave()}
      onCancel={onDone}
      saving={save.isPending}
      errorMessage={saveError}
    >
      <FormTextField
        control={control}
        name="title"
        label={t('assignments.title')}
        maxLength={120}
      />
      <FormTextField
        control={control}
        name="instructions"
        label={t('assignments.instructions')}
        multiline
        maxLength={4000}
      />
      <View className="gap-4 tablet:flex-row">
        <FormDateField control={control} name="dueOn" label={t('assignments.dueOn')} />
        <View className="tablet:flex-1">
          <FormSelect
            control={control}
            name="dueTime"
            label={t('assignments.dueTime')}
            options={times.map((clock) => ({
              value: clock,
              label: formatIstTime(istInstant('2026-01-01', clock)),
            }))}
          />
        </View>
        <View className="tablet:flex-1">
          <FormTextField
            control={control}
            name="maxMarks"
            label={t('assignments.maxMarks')}
            keyboardType="number-pad"
            maxLength={4}
          />
        </View>
      </View>
      <View className="gap-2">
        <Text variant="small" tone="secondary" className="font-semibold">
          {t('assignments.lateRule.label')}
        </Text>
        <Controller
          control={control}
          name="late"
          render={({ field }) => (
            <ChoiceChips<LateRule>
              label={t('assignments.lateRule.label')}
              options={LATE_RULES.map((value) => ({
                value,
                label: t(`assignments.lateRule.${value}`),
              }))}
              value={field.value}
              onChange={field.onChange}
            />
          )}
        />
        {late === 'until' ? (
          <FormDateField
            control={control}
            name="closesOn"
            label={t('assignments.lateRule.closesOn')}
          />
        ) : null}
        <Text variant="small" tone="muted">
          {t(`assignments.lateRule.${late}Hint`)}
        </Text>
      </View>
      <View className="gap-2">
        <Text variant="small" tone="secondary" className="font-semibold">
          {t('assignments.worksheet')}
        </Text>
        {file ? (
          <View className="flex-row items-center">
            <View className="min-w-0 flex-1">
              <ListItem icon={FileText} title={file.name} subtitle={formatBytes(file.size)} />
            </View>
            <Button
              label={t('assignments.removeWorksheet')}
              icon={X}
              variant="ghost"
              onPress={() => setFile(null)}
            />
          </View>
        ) : null}
        <FileUploader
          target={{ area: 'content', branchId: target.branchId }}
          label={file ? t('content.note.replace') : t('assignments.addWorksheet')}
          disabled={save.isPending}
          onUploaded={(id, picked) => setFile({ id, name: picked.name, size: picked.size })}
        />
      </View>
      {row ? null : (
        <Text variant="small" tone="muted">
          {t('assignments.tellsStudents')}
        </Text>
      )}
      {row ? (
        <DeleteButton
          label={t('content.delete')}
          question={t('assignments.deleteConfirm', { title: row.title })}
          deleting={remove.isPending}
          onDelete={() =>
            remove.mutate(row.id, {
              onSuccess: () => {
                toast.show(t('content.deleted'));
                onDone();
              },
              onError: (error) => toast.show(t(toAppError(error).messageKey), 'error'),
            })
          }
        />
      ) : null}
    </EditorCard>
  );
}
