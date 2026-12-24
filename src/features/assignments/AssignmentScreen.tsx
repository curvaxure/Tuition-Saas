import { zodResolver } from '@hookform/resolvers/zod';
import { router, useLocalSearchParams } from 'expo-router';
import {
  ArrowLeft,
  Camera,
  ChevronRight,
  FileText,
  Pencil,
  Send,
  Undo2,
  X,
} from 'lucide-react-native';
import { useState } from 'react';
import { useForm } from 'react-hook-form';
import { useTranslation } from 'react-i18next';
import { View } from 'react-native';
import type { z } from 'zod';

import { PageBody, QueryView } from '@/components/editor';
import { FileUploader } from '@/components/files/FileUploader';
import { FileViewer } from '@/components/files/FileViewer';
import { FormTextField, useSaveError } from '@/components/formFields';
import { Button, Card, Heading, ListItem, StatusLabel, Text, useToast } from '@/components/ui';
import { CONTENT_FOLDER, type ContentSection } from '@/features/content/ContentHomeScreen';
import { formatDate, formatIstTime, istDate } from '@/lib/dates';
import { formatBytes, isImageType } from '@/lib/files';
import type { AnswerFile, AssignmentDetail, QueueRow } from '@/services/assignmentsApi';

import { AssignmentEditor, closeNote, dueWhen, isClosed } from './AssignmentsTab';
import {
  useAssignment,
  useGrade,
  useGradingQueue,
  useAnswerDraft,
  useMySubmission,
  useSubmitAnswer,
  useRemoveAnswerFile,
  useSettleAtDue,
  useUndoTurnIn,
} from './queries';
import { answerSchema, formatMarks, gradeSchema, type AnswerForm, type GradeForm } from './schema';

const MAX_FILES = 5;

const when = (at: string) => `${formatDate(istDate(at))}, ${formatIstTime(at)}`;

/**
 * One assignment. Staff see the class's answers and grade them; a student
 * uploads their answer and later sees marks and reply.
 */
export function AssignmentScreen({ section }: { section: ContentSection }) {
  const { t } = useTranslation();
  const { id = '' } = useLocalSearchParams<{ id: string }>();
  const assignment = useAssignment(id);
  const [editing, setEditing] = useState(false);
  const data = assignment.data;
  const goBack = () => {
    if (router.canGoBack()) router.back();
    else if (data)
      router.replace({
        pathname: `/${section}/${CONTENT_FOLDER[section]}/[batchId]/[subjectId]`,
        params: { batchId: data.batchId, subjectId: data.subjectId },
      } as never);
    else router.replace(`/${section}/${CONTENT_FOLDER[section]}` as never);
  };

  return (
    <PageBody>
      <View className="flex-row">
        <Button
          label={data?.subjectName ?? t(`content.home.${section}`)}
          icon={ArrowLeft}
          variant="ghost"
          onPress={goBack}
        />
      </View>
      <QueryView
        pending={assignment.isPending}
        error={assignment.isError}
        onRetry={() => void assignment.refetch()}
      >
        {data ? (
          <>
            {editing ? (
              <View className="w-full max-w-reading">
                <AssignmentEditor
                  target={{
                    branchId: data.branchId,
                    batchId: data.batchId,
                    subjectId: data.subjectId,
                  }}
                  row={{ ...data, fileName: null, fileSize: null }}
                  onDone={() => {
                    setEditing(false);
                    void assignment.refetch();
                  }}
                />
              </View>
            ) : (
              <AssignmentCard
                data={data}
                onEdit={section !== 'student' && data.canEdit ? () => setEditing(true) : undefined}
              />
            )}
            {section === 'student' ? (
              <AnswerPanel assignment={data} />
            ) : (
              <GradingPanel assignment={data} />
            )}
          </>
        ) : null}
      </QueryView>
    </PageBody>
  );
}

function AssignmentCard({ data, onEdit }: { data: AssignmentDetail; onEdit?: () => void }) {
  const { t } = useTranslation();
  return (
    <Card className="w-full max-w-reading gap-3">
      <View className="gap-1">
        <Heading variant="title">{data.title}</Heading>
        <Text tone="secondary">
          {data.subjectName} · {data.batchName}
        </Text>
      </View>
      <Text variant="bodyStrong">
        {t('assignments.due', { when: dueWhen(data.dueAt) })} ·{' '}
        {t('assignments.outOf', { max: data.maxMarks })}
      </Text>
      {closeNote(data, t) ? <Text tone="secondary">{closeNote(data, t)}</Text> : null}
      {data.instructions ? <Text>{data.instructions}</Text> : null}
      {data.fileId ? <FileViewer fileId={data.fileId} label={t('assignments.worksheet')} /> : null}
      <Text variant="small" tone="muted">
        {t('assignments.setBy', {
          name: data.authorName,
          date: formatDate(istDate(data.createdAt)),
        })}
      </Text>
      {onEdit ? (
        <View className="flex-row">
          <Button
            label={t('assignments.edit')}
            icon={Pencil}
            variant="secondary"
            onPress={onEdit}
          />
        </View>
      ) : null}
    </Card>
  );
}

function AnswerFiles({ files }: { files: AnswerFile[] }) {
  const { t } = useTranslation();
  return (
    <View className="gap-2">
      {files.map((file, index) => (
        <FileViewer
          key={file.id}
          fileId={file.id}
          label={t('assignments.answerFile', { number: index + 1 })}
        />
      ))}
    </View>
  );
}

// ---------------------------------------------------------------------
// Staff: answers and grading
// ---------------------------------------------------------------------

function QueueStatus({ row, max }: { row: QueueRow; max: number }) {
  const { t } = useTranslation();
  if (!row.submissionId)
    return <StatusLabel status="notSubmitted" label={t('assignments.status.notSubmitted')} />;
  if (row.marks !== null)
    return (
      <StatusLabel
        status="approved"
        label={t('assignments.status.graded', { marks: formatMarks(row.marks), max })}
      />
    );
  return row.late ? (
    <StatusLabel status="late" label={t('assignments.status.waitingLate')} />
  ) : (
    <StatusLabel status="pending" label={t('assignments.status.waiting')} />
  );
}

function GradingPanel({ assignment }: { assignment: AssignmentDetail }) {
  const { t } = useTranslation();
  const queue = useGradingQueue(assignment.id, true);
  useSettleAtDue(assignment, true);
  const [openId, setOpenId] = useState<string | null>(null);
  const rows = queue.data ?? [];
  const submitted = rows.filter((row) => row.submissionId);
  const graded = submitted.filter((row) => row.marks !== null);
  const open = rows.find((row) => row.studentId === openId) ?? null;

  /** The next answer still waiting after this student, if any. */
  const nextWaiting = (after: string) => {
    const waiting = rows.filter((row) => row.submissionId && row.marks === null);
    const index = waiting.findIndex((row) => row.studentId === after);
    return waiting[index + 1] ?? waiting.find((row) => row.studentId !== after) ?? null;
  };

  return (
    <View className="w-full max-w-reading gap-3">
      <Heading variant="heading">{t('assignments.answers')}</Heading>
      <QueryView
        pending={queue.isPending}
        error={queue.isError}
        onRetry={() => void queue.refetch()}
      >
        <Text tone="secondary">
          {t('assignments.counts', {
            submitted: submitted.length,
            students: rows.length,
            graded: graded.length,
          })}
        </Text>
        {open && open.submissionId ? (
          <GradeCard
            key={open.studentId}
            row={open}
            maxMarks={assignment.maxMarks}
            canGrade={assignment.canGrade}
            onClose={() => setOpenId(null)}
            onSaved={() => setOpenId(nextWaiting(open.studentId)?.studentId ?? null)}
          />
        ) : null}
        <Card padded={false} className="gap-0">
          {rows.map((row, index) => (
            <ListItem
              key={row.studentId}
              title={row.fullName}
              subtitle={
                row.submittedAt
                  ? `${row.admissionNo} · ${t('assignments.submittedOn', { when: when(row.submittedAt) })}`
                  : row.admissionNo
              }
              right={<QueueStatus row={row} max={assignment.maxMarks} />}
              onPress={row.submissionId ? () => setOpenId(row.studentId) : undefined}
              className={index < rows.length - 1 ? 'border-b border-default' : undefined}
            />
          ))}
        </Card>
      </QueryView>
    </View>
  );
}

function GradeCard({
  row,
  maxMarks,
  canGrade,
  onClose,
  onSaved,
}: {
  row: QueueRow;
  maxMarks: number;
  canGrade: boolean;
  onClose: () => void;
  onSaved: () => void;
}) {
  const { t } = useTranslation();
  const toast = useToast();
  const grade = useGrade();
  const saveError = useSaveError(grade.error);
  const schema = gradeSchema(maxMarks);
  const { control, handleSubmit } = useForm<GradeForm, unknown, z.output<typeof schema>>({
    resolver: zodResolver(schema),
    defaultValues: {
      marks: row.marks === null ? '' : formatMarks(row.marks),
      reply: row.reply ?? '',
    },
  });

  const onSave = handleSubmit((values) =>
    grade.mutate(
      { submissionId: row.submissionId ?? '', marks: Number(values.marks), reply: values.reply },
      {
        onSuccess: () => {
          toast.show(t('assignments.gradeSaved', { name: row.fullName }), 'success');
          onSaved();
        },
      },
    ),
  );

  return (
    <Card className="gap-4">
      <View className="flex-row items-start justify-between gap-2">
        <View className="min-w-0 flex-1 gap-1">
          <Text variant="bodyStrong">{row.fullName}</Text>
          <Text variant="small" tone="secondary">
            {row.submittedAt ? t('assignments.submittedOn', { when: when(row.submittedAt) }) : ''}
            {row.late ? ` · ${t('assignments.late')}` : ''}
          </Text>
        </View>
        <Button label={t('assignments.close')} icon={X} variant="ghost" onPress={onClose} />
      </View>
      {row.note ? <Text>“{row.note}”</Text> : null}
      <AnswerFiles files={row.files} />
      {canGrade ? (
        <>
          <View className="tablet:max-w-reading">
            <FormTextField
              control={control}
              name="marks"
              label={t('assignments.marks', { max: maxMarks })}
              keyboardType="decimal-pad"
              maxLength={6}
            />
          </View>
          <FormTextField
            control={control}
            name="reply"
            label={t('assignments.reply')}
            multiline
            maxLength={1000}
          />
          {saveError ? (
            <Text tone="error" accessibilityRole="alert">
              {saveError}
            </Text>
          ) : null}
          <View className="flex-row flex-wrap gap-2">
            <Button
              label={t('assignments.saveGrade')}
              icon={ChevronRight}
              loading={grade.isPending}
              onPress={() => void onSave()}
            />
          </View>
          <Text variant="small" tone="muted">
            {t('assignments.gradeHint')}
          </Text>
        </>
      ) : row.marks !== null ? (
        <Text>
          {t('assignments.status.graded', { marks: formatMarks(row.marks), max: maxMarks })}
          {row.reply ? ` · ${row.reply}` : ''}
        </Text>
      ) : null}
    </Card>
  );
}

// ---------------------------------------------------------------------
// Student: answer
// ---------------------------------------------------------------------

function AnswerPanel({ assignment }: { assignment: AssignmentDetail }) {
  const { t } = useTranslation();
  const toast = useToast();
  const mine = useMySubmission(assignment.id, true);
  const data = mine.data;
  // Only needed when nothing is turned in: the draft left by Undo turn in.
  const draft = useAnswerDraft(assignment.id, mine.isSuccess && data === null);
  const undo = useUndoTurnIn();
  const undoError = useSaveError(undo.error);
  const pending = mine.isPending || (data === null && draft.isPending);
  const closed = isClosed(assignment);
  // Nothing turned in: a draft left at the due time is turned in then.
  useSettleAtDue(assignment, mine.isSuccess && data === null);

  return (
    <View className="w-full max-w-reading gap-3">
      <Heading variant="heading">{t('assignments.yourAnswer')}</Heading>
      <QueryView
        pending={pending}
        error={mine.isError || draft.isError}
        onRetry={() => void (mine.isError ? mine.refetch() : draft.refetch())}
      >
        {data && data.marks !== null ? (
          <Card className="gap-3">
            <StatusLabel
              status="approved"
              label={t('assignments.status.graded', {
                marks: formatMarks(data.marks),
                max: assignment.maxMarks,
              })}
            />
            {data.reply ? (
              <View className="gap-1">
                <Text variant="small" tone="secondary" className="font-semibold">
                  {t('assignments.teacherReply')}
                </Text>
                <Text>{data.reply}</Text>
              </View>
            ) : null}
            <Text variant="small" tone="secondary">
              {t('assignments.submittedOn', { when: when(data.submittedAt) })}
            </Text>
            <AnswerFiles files={data.files} />
          </Card>
        ) : data ? (
          <Card className="gap-3">
            <StatusLabel
              status={data.late ? 'late' : 'marked'}
              label={
                data.late
                  ? t('assignments.status.submittedLate')
                  : t('assignments.status.submitted')
              }
            />
            <Text variant="small" tone="secondary">
              {t('assignments.submittedOn', { when: when(data.submittedAt) })}
            </Text>
            {data.note ? <Text>“{data.note}”</Text> : null}
            <AnswerFiles files={data.files} />
            {undoError ? (
              <Text tone="error" accessibilityRole="alert">
                {undoError}
              </Text>
            ) : null}
            {closed ? null : (
              <View className="flex-row">
                <Button
                  label={t('assignments.undoTurnIn')}
                  icon={Undo2}
                  variant="secondary"
                  loading={undo.isPending}
                  onPress={() =>
                    undo.mutate(assignment.id, {
                      onSuccess: () => toast.show(t('assignments.undone'), 'success'),
                    })
                  }
                />
              </View>
            )}
            <Text variant="small" tone="muted">
              {closed ? t('assignments.closedHint') : t('assignments.undoHint')}
            </Text>
          </Card>
        ) : closed ? (
          <Card className="gap-2">
            <View className="flex-row">
              <StatusLabel status="notSubmitted" label={t('assignments.status.closed')} />
            </View>
            <Text tone="secondary">{t('assignments.closedNotTurnedIn')}</Text>
          </Card>
        ) : (
          <View className="gap-3">
            <View className="flex-row">
              <StatusLabel status="notSubmitted" label={t('assignments.status.assigned')} />
            </View>
            {draft.data ? (
              <Text variant="small" tone="secondary">
                {t('assignments.draftHint')}
              </Text>
            ) : null}
            <AnswerEditor
              key={draft.data ? 'draft' : 'new'}
              assignment={assignment}
              current={draft.data ?? null}
              onDone={() => undefined}
            />
          </View>
        )}
      </QueryView>
    </View>
  );
}

function AnswerEditor({
  assignment,
  current,
  onDone,
}: {
  assignment: AssignmentDetail;
  current: { files: AnswerFile[]; note: string | null } | null;
  onDone: () => void;
}) {
  const { t } = useTranslation();
  const toast = useToast();
  const submit = useSubmitAnswer();
  const removeFile = useRemoveAnswerFile();
  const saveError = useSaveError(submit.error ?? removeFile.error);
  const [files, setFiles] = useState<{ id: string; name: string; size: number; mime: string }[]>(
    current?.files.map((file) => ({ ...file })) ?? [],
  );
  const [needFile, setNeedFile] = useState(false);
  const { control, handleSubmit } = useForm<AnswerForm, unknown, z.output<typeof answerSchema>>({
    resolver: zodResolver(answerSchema),
    defaultValues: { note: current?.note ?? '' },
  });
  const full = files.length >= MAX_FILES;
  const target = { area: 'submission' as const, branchId: assignment.branchId };
  const add = (id: string, picked: { name: string; size: number; mimeType?: string | null }) => {
    setFiles((list) => [
      ...list,
      { id, name: picked.name, size: picked.size, mime: picked.mimeType ?? '' },
    ]);
    setNeedFile(false);
  };

  const onSubmit = handleSubmit((values) => {
    if (files.length === 0) {
      setNeedFile(true);
      return;
    }
    submit.mutate(
      { assignmentId: assignment.id, fileIds: files.map((file) => file.id), note: values.note },
      {
        onSuccess: () => {
          toast.show(t('assignments.sent'), 'success');
          onDone();
        },
      },
    );
  });

  return (
    <Card className="gap-4">
      {files.length > 0 ? (
        <View className="gap-0">
          {files.map((file, index) => (
            <View key={file.id} className="flex-row items-center">
              <View className="min-w-0 flex-1">
                <ListItem
                  icon={isImageType(file.mime) ? Camera : FileText}
                  title={file.name}
                  subtitle={formatBytes(file.size)}
                />
              </View>
              <Button
                label={t('assignments.removeFile')}
                icon={X}
                variant="ghost"
                accessibilityLabel={t('assignments.removeFileNamed', { number: index + 1 })}
                disabled={removeFile.isPending}
                onPress={() =>
                  removeFile.mutate(
                    { assignmentId: assignment.id, fileId: file.id },
                    {
                      onSuccess: () =>
                        setFiles((list) => list.filter((item) => item.id !== file.id)),
                    },
                  )
                }
              />
            </View>
          ))}
        </View>
      ) : (
        <Text tone="secondary">{t('assignments.answerHint')}</Text>
      )}
      {full ? (
        <Text variant="small" tone="muted">
          {t('assignments.filesFull', { max: MAX_FILES })}
        </Text>
      ) : (
        <View className="gap-2 tablet:flex-row">
          <FileUploader
            target={target}
            source="images"
            label={t('assignments.addPhoto')}
            disabled={submit.isPending}
            onUploaded={add}
          />
          <FileUploader
            target={target}
            label={t('assignments.addFile')}
            disabled={submit.isPending}
            onUploaded={add}
          />
        </View>
      )}
      <FormTextField
        control={control}
        name="note"
        label={t('assignments.note')}
        multiline
        maxLength={500}
      />
      {needFile || saveError ? (
        <Text tone="error" accessibilityRole="alert">
          {needFile ? t('assignments.needFile') : saveError}
        </Text>
      ) : null}
      <View className="flex-row flex-wrap gap-2">
        <Button
          label={t('assignments.send')}
          icon={Send}
          loading={submit.isPending}
          onPress={() => void onSubmit()}
        />
        {current ? (
          <Button
            label={t('setup.cancel')}
            variant="ghost"
            disabled={submit.isPending}
            onPress={onDone}
          />
        ) : null}
      </View>
      <Text variant="small" tone="muted">
        {t('assignments.photoHint')}
      </Text>
    </Card>
  );
}
