import { zodResolver } from '@hookform/resolvers/zod';
import { FileText, X } from 'lucide-react-native';
import { useState } from 'react';
import { useForm } from 'react-hook-form';
import { useTranslation } from 'react-i18next';
import { View } from 'react-native';
import type { z } from 'zod';

import { EditorCard } from '@/components/editor';
import { FileUploader } from '@/components/files/FileUploader';
import { FileViewer } from '@/components/files/FileViewer';
import { FormTextField, useSaveError } from '@/components/formFields';
import { Button, Card, Icon, Text, useToast } from '@/components/ui';
import { toAppError } from '@/lib/errors';
import { formatBytes } from '@/lib/files';
import type { ContentItem } from '@/services/contentApi';

import { DeleteButton } from './parts';
import { useDeleteContent, useSaveClassNote, useSaveNote, useSaveRecording } from './queries';
import {
  classNoteSchema,
  noteSchema,
  recordingSchema,
  type ClassNoteForm,
  type NoteForm,
  type RecordingForm,
} from './schema';

interface Target {
  branchId: string;
  batchId: string;
  subjectId: string;
}

/** The file a form holds: the saved one, or one just uploaded. */
interface HeldFile {
  id: string;
  name: string;
  size: number;
}

/** Add or change a note: title, description, one file. */
export function NoteEditor({
  target,
  item,
  onDone,
}: {
  target: Target;
  /** Null adds a note. */
  item: ContentItem | null;
  onDone: () => void;
}) {
  const { t } = useTranslation();
  const toast = useToast();
  const save = useSaveNote();
  const remove = useDeleteContent();
  const saveError = useSaveError(save.error);
  const [file, setFile] = useState<HeldFile | null>(
    item?.fileId ? { id: item.fileId, name: item.fileName ?? '', size: item.fileSize ?? 0 } : null,
  );
  const [needFile, setNeedFile] = useState(false);
  const { control, handleSubmit } = useForm<NoteForm, unknown, z.output<typeof noteSchema>>({
    resolver: zodResolver(noteSchema),
    defaultValues: { title: item?.title ?? '', description: item?.body ?? '' },
  });

  const onSave = handleSubmit((values) => {
    if (!file) {
      setNeedFile(true);
      return;
    }
    save.mutate(
      { id: item?.id ?? null, ...target, ...values, fileId: file.id },
      {
        onSuccess: () => {
          toast.show(t('content.saved'), 'success');
          onDone();
        },
      },
    );
  });

  return (
    <EditorCard
      title={item ? t('content.note.edit') : t('content.note.new')}
      onSave={() => void onSave()}
      onCancel={onDone}
      saving={save.isPending}
      errorMessage={saveError}
    >
      <FormTextField
        control={control}
        name="title"
        label={t('content.note.title')}
        maxLength={120}
      />
      <FormTextField
        control={control}
        name="description"
        label={t('content.note.description')}
        multiline
        maxLength={2000}
      />
      <View className="gap-2">
        <Text variant="small" tone="secondary" className="font-semibold">
          {t('content.note.file')}
        </Text>
        {file ? (
          // Canvas T-ContentItem: the file shown large on a warm-grey card.
          <Card tone="subtle" className="items-center justify-center gap-2 py-8">
            <Icon icon={FileText} size={44} tone="secondary" />
            <Text variant="caption" tone="muted" className="text-center">
              {`${file.name} · ${formatBytes(file.size)}`}
            </Text>
          </Card>
        ) : null}
        <FileUploader
          target={{ area: 'content', branchId: target.branchId }}
          label={file ? t('content.note.replace') : t('content.note.upload')}
          disabled={save.isPending}
          onUploaded={(id, picked) => {
            setFile({ id, name: picked.name, size: picked.size });
            setNeedFile(false);
          }}
        />
        <Text variant="small" tone={needFile ? 'error' : 'muted'}>
          {needFile ? t('content.note.needFile') : t('content.note.fileHint')}
        </Text>
      </View>
      {item ? (
        <DeleteButton
          label={t('content.delete')}
          question={t('content.deleteConfirm', { title: item.title ?? '' })}
          deleting={remove.isPending}
          onDelete={() =>
            remove.mutate(
              { kind: 'note', id: item.id },
              {
                onSuccess: () => {
                  toast.show(t('content.deleted'));
                  onDone();
                },
                onError: (error) => toast.show(t(toAppError(error).messageKey), 'error'),
              },
            )
          }
        />
      ) : null}
    </EditorCard>
  );
}

/** Add or change a recording: title and a YouTube link. */
export function RecordingEditor({
  target,
  item,
  onDone,
}: {
  target: Target;
  item: ContentItem | null;
  onDone: () => void;
}) {
  const { t } = useTranslation();
  const toast = useToast();
  const save = useSaveRecording();
  const remove = useDeleteContent();
  const saveError = useSaveError(save.error);
  const { control, handleSubmit } = useForm<
    RecordingForm,
    unknown,
    z.output<typeof recordingSchema>
  >({
    resolver: zodResolver(recordingSchema),
    // The link is not shown back: a saved recording shows its video id.
    defaultValues: { title: item?.title ?? '', link: item?.youtubeId ?? '' },
  });

  const onSave = handleSubmit((values) =>
    save.mutate(
      { id: item?.id ?? null, ...target, lectureId: item?.lectureId ?? null, ...values },
      {
        onSuccess: () => {
          toast.show(t('content.saved'), 'success');
          onDone();
        },
      },
    ),
  );

  return (
    <EditorCard
      title={item ? t('content.recording.edit') : t('content.recording.new')}
      onSave={() => void onSave()}
      onCancel={onDone}
      saving={save.isPending}
      errorMessage={saveError}
    >
      <FormTextField
        control={control}
        name="title"
        label={t('content.recording.title')}
        maxLength={120}
      />
      <FormTextField
        control={control}
        name="link"
        label={t('content.recording.link')}
        hint={t('content.recording.linkHint')}
        autoCapitalize="none"
        keyboardType="url"
        maxLength={300}
      />
      {item ? (
        <DeleteButton
          label={t('content.delete')}
          question={t('content.deleteConfirm', { title: item.title ?? '' })}
          deleting={remove.isPending}
          onDelete={() =>
            remove.mutate(
              { kind: 'recording', id: item.id },
              {
                onSuccess: () => {
                  toast.show(t('content.deleted'));
                  onDone();
                },
                onError: (error) => toast.show(t(toAppError(error).messageKey), 'error'),
              },
            )
          }
        />
      ) : null}
    </EditorCard>
  );
}

/** Write or change a lecture's class note: text and/or a photo of the board. */
export function ClassNoteEditor({
  lectureId,
  branchId,
  note,
  onDone,
}: {
  lectureId: string;
  branchId: string;
  /** The live class note, or null to write one. */
  note: { id: string; body: string | null; fileId: string | null } | null;
  onDone: () => void;
}) {
  const { t } = useTranslation();
  const toast = useToast();
  const save = useSaveClassNote();
  const remove = useDeleteContent();
  const saveError = useSaveError(save.error);
  const [fileId, setFileId] = useState<string | null>(note?.fileId ?? null);
  const [empty, setEmpty] = useState(false);
  const { control, handleSubmit } = useForm<
    ClassNoteForm,
    unknown,
    z.output<typeof classNoteSchema>
  >({
    resolver: zodResolver(classNoteSchema),
    defaultValues: { body: note?.body ?? '' },
  });

  const onSave = handleSubmit((values) => {
    if (!values.body && !fileId) {
      setEmpty(true);
      return;
    }
    save.mutate(
      { lectureId, body: values.body, fileId },
      {
        onSuccess: () => {
          toast.show(t('content.saved'), 'success');
          onDone();
        },
      },
    );
  });

  return (
    <EditorCard
      title={note ? t('content.classNote.edit') : t('content.classNote.write')}
      onSave={() => void onSave()}
      onCancel={onDone}
      saving={save.isPending}
      errorMessage={empty ? t('content.classNote.empty') : saveError}
    >
      <FormTextField
        control={control}
        name="body"
        label={t('content.classNote.body')}
        multiline
        maxLength={4000}
      />
      <View className="gap-2">
        {fileId ? (
          <View className="gap-2">
            <FileViewer fileId={fileId} label={t('content.classNote.photo')} />
            <Button
              label={t('content.classNote.removeFile')}
              icon={X}
              variant="ghost"
              onPress={() => setFileId(null)}
            />
          </View>
        ) : null}
        <FileUploader
          target={{ area: 'content', branchId }}
          source="images"
          label={fileId ? t('content.classNote.changePhoto') : t('content.classNote.addPhoto')}
          disabled={save.isPending}
          onUploaded={(id) => {
            setFileId(id);
            setEmpty(false);
          }}
        />
      </View>
      {note ? (
        <DeleteButton
          label={t('content.delete')}
          question={t('content.classNote.deleteConfirm')}
          deleting={remove.isPending}
          onDelete={() =>
            remove.mutate(
              { kind: 'class_note', id: note.id },
              {
                onSuccess: () => {
                  toast.show(t('content.deleted'));
                  onDone();
                },
                onError: (error) => toast.show(t(toAppError(error).messageKey), 'error'),
              },
            )
          }
        />
      ) : null}
    </EditorCard>
  );
}
