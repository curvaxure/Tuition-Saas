// A note on the teacher's class page, opened in place (canvas T-ContentItem
// and W-T-ContentItem): the back row with the title and "Note · 9A Maths",
// the file shown large on a warm-grey card, Title and Description,
// "Shared with" the class, and the rows Replace file and Delete note; web
// puts the file on the left and the "Note" and "More" cards on the right.
// A new note starts with the "Attach a file" row in place of the preview.
import { zodResolver } from '@hookform/resolvers/zod';
import { FileText, RefreshCw } from 'lucide-react-native';
import { useState } from 'react';
import { useForm } from 'react-hook-form';
import { useTranslation } from 'react-i18next';
import { View } from 'react-native';
import type { z } from 'zod';

import { ChoiceChips } from '@/components/editor';
import { FormTextField, useSaveError } from '@/components/formFields';
import { Card, Icon, ListItem, Text, useToast } from '@/components/ui';
import {
  AttachCard,
  FieldLabel,
  FormColumns,
  FormFoot,
  FormSection,
  fileLine,
  type FormFile,
} from '@/features/teacher/formParts';
import { BackRow, DeleteRow, useWide } from '@/features/teacher/parts';
import { toAppError } from '@/lib/errors';
import type { ContentItem } from '@/services/contentApi';

import { useDeleteContent, useSaveNote } from './queries';
import { noteSchema, type NoteForm } from './schema';

interface Target {
  branchId: string;
  batchId: string;
  subjectId: string;
}

/** Add or change a note on the teacher's class page. */
export function TeacherNoteEditor({
  target,
  item,
  className,
  onDone,
}: {
  target: Target;
  /** Null adds a note. */
  item: ContentItem | null;
  /** "9A · Maths", for the back row and "Shared with". */
  className: string;
  onDone: () => void;
}) {
  const { t } = useTranslation();
  const toast = useToast();
  const wide = useWide();
  const save = useSaveNote();
  const remove = useDeleteContent();
  const saveError = useSaveError(save.error);
  const [file, setFile] = useState<FormFile | null>(
    item?.fileId ? { id: item.fileId, name: item.fileName ?? '', size: item.fileSize ?? 0 } : null,
  );
  const [needFile, setNeedFile] = useState(false);
  const [replacing, setReplacing] = useState(false);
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

  const pickFile = (next: FormFile | null) => {
    setFile(next);
    if (next) {
      setNeedFile(false);
      setReplacing(false);
    }
  };

  // Canvas: the file shown large on a warm-grey card (200 high, 260 on web:
  // 64 / 96 padding around the 44 icon and the caption).
  const preview =
    file && !replacing ? (
      <Card
        tone="subtle"
        accessible
        accessibilityLabel={`${file.name}, ${fileLine(file)}`}
        className="items-center justify-center gap-2 py-16 tablet:py-24"
      >
        <Icon icon={FileText} size={44} tone="secondary" />
        <Text variant="caption" tone="muted" className="text-center">
          {fileLine(file) || file.name}
        </Text>
      </Card>
    ) : (
      <AttachCard
        branchId={target.branchId}
        file={replacing ? null : file}
        onChange={pickFile}
        attachLabel={replacing ? t('content.note.replace') : t('teacherForms.attachFile')}
        hint={needFile ? t('content.note.needFile') : t('teacherForms.attachHint')}
        hintTone={needFile ? 'error' : 'muted'}
        disabled={save.isPending}
      />
    );

  const fields = (
    <FormSection title={t('teacherForms.note')}>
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
      <View className="gap-1.5">
        <FieldLabel label={t('teacherForms.sharedWith')} />
        <ChoiceChips
          label={t('teacherForms.sharedWith')}
          options={[{ value: 'class', label: className }]}
          value="class"
          onChange={() => undefined}
        />
      </View>
    </FormSection>
  );

  const more =
    item || (file && !replacing) ? (
      <View className="gap-3">
        {wide ? <Text variant="heading">{t('teacherForms.more')}</Text> : null}
        <Card padded={false}>
          {file && !replacing ? (
            <ListItem
              icon={RefreshCw}
              iconTone="n"
              title={t('content.note.replace')}
              subtitle={t('teacherForms.replaceSub')}
              onPress={() => setReplacing(true)}
            />
          ) : null}
          {item ? (
            <DeleteRow
              divider={file !== null && !replacing}
              title={t('teacherForms.deleteNote')}
              sub={t('teacherForms.deleteNoteSub')}
              question={t('content.deleteConfirm', { title: item.title ?? '' })}
              keepLabel={t('teacherForms.keep')}
              deleteLabel={t('content.delete')}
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
        </Card>
      </View>
    ) : null;

  return (
    <View className="w-full gap-3 tablet:gap-4">
      <BackRow
        title={item?.title ?? t('content.note.new')}
        sub={t('teacherForms.noteOf', { name: className })}
        onBack={onDone}
      />
      <FormColumns
        main={preview}
        side={
          <>
            {fields}
            {more}
          </>
        }
      />
      <FormFoot
        cancelLabel={t('setup.cancel')}
        onCancel={onDone}
        saveLabel={t('setup.save')}
        onSave={() => void onSave()}
        saving={save.isPending}
        errorMessage={saveError}
      />
    </View>
  );
}
