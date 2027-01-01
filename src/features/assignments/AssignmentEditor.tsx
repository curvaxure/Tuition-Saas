// Set or change an assignment, drawn to the canvas boards T-AssignmentNew
// and W-T-AssignmentNew: title and instructions, the file card with
// "Attach a file", Due and Marks side by side, "Give to" with the class,
// the "Take late answers" switch, and the foot with Cancel and Post (web:
// an "Assignment" card beside a "Settings" card, buttons on the right).
// Shown in place where the assignment lives (class page, assignment page,
// assignments list), never on a page of its own.
import { zodResolver } from '@hookform/resolvers/zod';
import { Send } from 'lucide-react-native';
import { useState } from 'react';
import { Controller, useForm, useWatch } from 'react-hook-form';
import { useTranslation } from 'react-i18next';
import { View } from 'react-native';
import type { z } from 'zod';

import { ChoiceChips } from '@/components/editor';
import { FormDateField, FormSelect, FormTextField, useSaveError } from '@/components/formFields';
import { Card, Switch, Text, useToast } from '@/components/ui';
import {
  AttachCard,
  FieldHalf,
  FieldLabel,
  FieldPair,
  FormColumns,
  FormFoot,
  FormHead,
  FormSection,
  type FormFile,
} from '@/features/teacher/formParts';
import { DeleteRow } from '@/features/teacher/parts';
import { addDays, formatIstTime, istClock, istDate, istInstant, todayIst } from '@/lib/dates';
import { toAppError } from '@/lib/errors';
import type { AssignmentRow } from '@/services/assignmentsApi';

import { useDeleteAssignment, useSaveAssignment } from './queries';
import { assignmentSchema, DUE_TIMES, type AssignmentForm, type LateRule } from './schema';

interface Target {
  branchId: string;
  batchId: string;
  subjectId: string;
}

/** The late rule an assignment was saved with. */
export function lateRuleOf(row: Pick<AssignmentRow, 'dueAt' | 'closesAt'> | null): LateRule {
  if (!row?.closesAt) return 'allowed';
  return Date.parse(row.closesAt) <= Date.parse(row.dueAt) ? 'none' : 'until';
}

/** Set or change an assignment. */
export function AssignmentEditor({
  target,
  row,
  onDone,
  onDeleted,
  batchName,
  subjectName,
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
  /** After a delete, when the editor sits on the deleted item's own page (leave it). */
  onDeleted?: () => void;
  /** The class, for the head ("9A · Maths") and the "Give to" chip. */
  batchName?: string;
  subjectName?: string;
}) {
  const { t } = useTranslation();
  const toast = useToast();
  const save = useSaveAssignment();
  const remove = useDeleteAssignment();
  const saveError = useSaveError(save.error);
  const [file, setFile] = useState<FormFile | null>(
    row?.fileId ? { id: row.fileId, name: row.fileName ?? '', size: row.fileSize ?? 0 } : null,
  );
  const { control, handleSubmit, setValue } = useForm<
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
  const sub = batchName && subjectName ? `${batchName} · ${subjectName}` : batchName;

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

  const main = (
    <FormSection title={t('teacherForms.assignment')}>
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
      <AttachCard
        branchId={target.branchId}
        file={file}
        onChange={setFile}
        attachLabel={file ? t('teacherForms.replaceFile') : t('teacherForms.attachFile')}
        hint={t('teacherForms.attachHint')}
        disabled={save.isPending}
      />
    </FormSection>
  );

  const side = (
    <FormSection title={t('teacherForms.settings')}>
      <FieldPair>
        <FieldHalf>
          <FormDateField control={control} name="dueOn" label={t('teacherForms.due')} />
        </FieldHalf>
        <FieldHalf>
          <FormSelect
            control={control}
            name="dueTime"
            label={t('teacherForms.dueAt')}
            options={times.map((clock) => ({
              value: clock,
              label: formatIstTime(istInstant('2026-01-01', clock)),
            }))}
          />
        </FieldHalf>
      </FieldPair>
      <FieldPair>
        <FieldHalf>
          <FormTextField
            control={control}
            name="maxMarks"
            label={t('teacherForms.marksOutOf')}
            keyboardType="number-pad"
            maxLength={4}
          />
        </FieldHalf>
        <FieldHalf>
          {late === 'until' ? (
            <FormDateField
              control={control}
              name="closesOn"
              label={t('assignments.lateRule.closesOn')}
            />
          ) : null}
        </FieldHalf>
      </FieldPair>
      {batchName ? (
        <View className="gap-1.5">
          <FieldLabel label={t('teacherForms.giveTo')} />
          <ChoiceChips
            label={t('teacherForms.giveTo')}
            options={[{ value: 'class', label: sub ?? batchName }]}
            value="class"
            onChange={() => undefined}
          />
        </View>
      ) : null}
      <Card padded={false} className="px-4 py-1.5">
        <Controller
          control={control}
          name="late"
          render={({ field }) => (
            <Switch
              label={t('teacherForms.takeLate')}
              description={t(`assignments.lateRule.${field.value}Hint`)}
              value={field.value !== 'none'}
              onValueChange={(on) => field.onChange(on ? 'allowed' : 'none')}
            />
          )}
        />
        {late !== 'none' ? (
          <View className="gap-2 pb-2.5">
            <ChoiceChips<LateRule>
              label={t('assignments.lateRule.label')}
              options={(['allowed', 'until'] as const).map((value) => ({
                value,
                label: t(`teacherForms.late.${value}`),
              }))}
              value={late}
              onChange={(value) => setValue('late', value)}
            />
          </View>
        ) : null}
      </Card>
      {row ? null : (
        <Text variant="small" tone="muted">
          {batchName
            ? t('teacherForms.tellsBatch', { batch: batchName })
            : t('assignments.tellsStudents')}
        </Text>
      )}
    </FormSection>
  );

  return (
    <View className="w-full gap-3 tablet:gap-4">
      <FormHead title={row ? t('assignments.editTitle') : t('assignments.newTitle')} sub={sub} />
      <FormColumns
        main={main}
        side={
          <>
            {side}
            {row ? (
              <Card padded={false}>
                <DeleteRow
                  divider={false}
                  title={t('teacherForms.deleteAssignment')}
                  sub={t('teacherForms.deleteAssignmentSub')}
                  question={t('assignments.deleteConfirm', { title: row.title })}
                  keepLabel={t('teacherForms.keep')}
                  deleteLabel={t('content.delete')}
                  deleting={remove.isPending}
                  onDelete={() =>
                    remove.mutate(row.id, {
                      onSuccess: () => {
                        toast.show(t('content.deleted'));
                        (onDeleted ?? onDone)();
                      },
                      onError: (error) => toast.show(t(toAppError(error).messageKey), 'error'),
                    })
                  }
                />
              </Card>
            ) : null}
          </>
        }
      />
      <FormFoot
        cancelLabel={t('setup.cancel')}
        onCancel={onDone}
        saveLabel={row ? t('setup.save') : t('teacherForms.post')}
        saveIcon={row ? undefined : Send}
        onSave={() => void onSave()}
        saving={save.isPending}
        errorMessage={saveError}
      />
    </View>
  );
}
