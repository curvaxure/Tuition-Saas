import { zodResolver } from '@hookform/resolvers/zod';
import { Camera, FileText, Send, Undo2, Upload, X } from 'lucide-react-native';
import { useState, type ReactNode } from 'react';
import { useForm } from 'react-hook-form';
import { useTranslation } from 'react-i18next';
import { View } from 'react-native';
import type { z } from 'zod';

import { QueryView } from '@/components/editor';
import { FileUploader } from '@/components/files/FileUploader';
import { FormTextField, useSaveError } from '@/components/formFields';
import {
  Button,
  Card,
  Icon,
  IconButton,
  ListItem,
  StatusLabel,
  Text,
  useToast,
} from '@/components/ui';
import { useSubjectTeachers } from '@/features/content/StudentClassroomScreen';
import { StickyBar, StudentBody } from '@/features/student/parts';
import { formatBytes, isImageType } from '@/lib/files';
import type { AnswerFile, AssignmentDetail } from '@/services/assignmentsApi';

import { isClosed } from './AssignmentsTab';
import {
  useAnswerDraft,
  useMySubmission,
  useRemoveAnswerFile,
  useSettleAtDue,
  useSubmitAnswer,
  useUndoTurnIn,
} from './queries';
import { answerSchema, type AnswerForm } from './schema';
import { AnswerFileList, ReplyCard, TurnedInCard } from './studentAnswerParts';

const MAX_FILES = 5;

/**
 * The student's answer under the assignment (canvas S-Assignment): the
 * upload card and Turn in bar before, the green "Submitted" card and the
 * teacher's reply after. Undo turn in stays until it is graded or closed.
 */
export function StudentAnswer({
  assignment,
  header,
}: {
  assignment: AssignmentDetail;
  header: ReactNode;
}) {
  const { t } = useTranslation();
  const toast = useToast();
  const teachers = useSubjectTeachers();
  const teacher = teachers.get(assignment.subjectId) ?? assignment.authorName;
  const mine = useMySubmission(assignment.id, true);
  const data = mine.data;
  const draft = useAnswerDraft(assignment.id, mine.isSuccess && data === null);
  const undo = useUndoTurnIn();
  const undoError = useSaveError(undo.error);
  const closed = isClosed(assignment);
  useSettleAtDue(assignment, mine.isSuccess && data === null);
  const pending = mine.isPending || (data === null && draft.isPending);
  const editing = !pending && data === null && !closed;

  const body = (
    <QueryView
      pending={pending}
      error={mine.isError || draft.isError}
      onRetry={() => void (mine.isError ? mine.refetch() : draft.refetch())}
    >
      {data ? (
        <>
          <TurnedInCard at={data.submittedAt} late={data.late} files={data.files.length} />
          <ReplyCard
            marks={data.marks}
            max={assignment.maxMarks}
            reply={data.reply}
            teacher={teacher}
          />
          {data.note ? <Text tone="secondary">“{data.note}”</Text> : null}
          <AnswerFileList files={data.files} />
          {undoError ? (
            <Text tone="error" accessibilityRole="alert">
              {undoError}
            </Text>
          ) : null}
          {data.marks === null && !closed ? (
            <Button
              label={t('assignments.undoTurnIn')}
              icon={Undo2}
              variant="outline"
              loading={undo.isPending}
              onPress={() =>
                undo.mutate(assignment.id, {
                  onSuccess: () => toast.show(t('assignments.undone'), 'success'),
                })
              }
            />
          ) : null}
          {data.marks === null ? (
            <Text variant="small" tone="muted">
              {closed ? t('assignments.closedHint') : t('assignments.undoHint')}
            </Text>
          ) : null}
        </>
      ) : closed ? (
        <Card>
          <StatusLabel status="notSubmitted" label={t('assignments.status.closed')} />
          <Text tone="secondary">{t('assignments.closedNotTurnedIn')}</Text>
        </Card>
      ) : null}
    </QueryView>
  );

  if (editing) {
    return (
      <AnswerEditor
        key={draft.data ? 'draft' : 'new'}
        assignment={assignment}
        current={draft.data ?? null}
        header={header}
      />
    );
  }
  return (
    <StudentBody reading>
      {header}
      {body}
    </StudentBody>
  );
}

function AnswerEditor({
  assignment,
  current,
  header,
}: {
  assignment: AssignmentDetail;
  current: { files: AnswerFile[]; note: string | null } | null;
  header: ReactNode;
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
      { onSuccess: () => toast.show(t('assignments.sent'), 'success') },
    );
  });

  return (
    <View className="flex-1">
      <StudentBody reading>
        {header}
        {current ? (
          <Text variant="small" tone="muted">
            {t('assignments.draftHint')}
          </Text>
        ) : null}
        <View className="items-center gap-2.5 rounded-card border-1.5 border-dashed border-strong p-6">
          <Icon icon={Upload} size={30} tone="accent2" />
          <Text variant="heading">{t('assignments.student.upload')}</Text>
          <Text variant="small" tone="muted" className="text-center">
            {full
              ? t('assignments.filesFull', { max: MAX_FILES })
              : t('assignments.student.sources')}
          </Text>
          {full ? null : (
            <View className="flex-row flex-wrap justify-center gap-2">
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
        </View>
        {files.length > 0 ? (
          <Card padded={false}>
            {files.map((file, index) => (
              <ListItem
                key={file.id}
                icon={isImageType(file.mime) ? Camera : FileText}
                iconTone="p"
                title={file.name}
                subtitle={formatBytes(file.size)}
                divider={index > 0}
                right={
                  <IconButton
                    icon={X}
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
                }
              />
            ))}
          </Card>
        ) : null}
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
        <Text variant="small" tone="muted">
          {t('assignments.photoHint')}
        </Text>
      </StudentBody>
      <StickyBar>
        <Button
          label={t('assignments.send')}
          icon={Send}
          className="flex-1"
          loading={submit.isPending}
          onPress={() => void onSubmit()}
        />
      </StickyBar>
    </View>
  );
}
