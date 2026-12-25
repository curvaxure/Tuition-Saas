// Grading one answer (canvas T-Grade, W-T-Grade): who turned it in and
// when, the answer files, the marks with − / + and quick picks, the reply,
// and Save and next.
import { zodResolver } from '@hookform/resolvers/zod';
import { Check, ChevronLeft, FileText, Minus, Plus } from 'lucide-react-native';
import { useForm, useWatch } from 'react-hook-form';
import { useTranslation } from 'react-i18next';
import { Pressable, View } from 'react-native';
import type { z } from 'zod';

import { ChoiceChips } from '@/components/editor';
import { FileViewer } from '@/components/files/FileViewer';
import { FormTextField, useSaveError } from '@/components/formFields';
import { Avatar, Button, Card, Icon, StatusLabel, Text, useToast } from '@/components/ui';
import { formatDate, formatIstTime, istDate } from '@/lib/dates';
import type { QueueRow } from '@/services/assignmentsApi';

import { useGrade } from './queries';
import { formatMarks, gradeSchema, type GradeForm } from './schema';

export const turnedInAt = (at: string) => `${formatDate(istDate(at))}, ${formatIstTime(at)}`;

/** Quick marks: full, and about 90, 75 and 50 per cent, in halves. */
function quickMarks(max: number): number[] {
  const half = (value: number) => Math.round(value * 2) / 2;
  return [...new Set([max, half(max * 0.9), half(max * 0.75), half(max * 0.5)])];
}

export function TeacherGradePanel({
  row,
  maxMarks,
  canGrade,
  wide,
  onPrevious,
  onSaved,
}: {
  row: QueueRow;
  maxMarks: number;
  canGrade: boolean;
  wide: boolean;
  /** Back to the answer before (phone bar); hidden when none. */
  onPrevious?: () => void;
  onSaved: () => void;
}) {
  const { t } = useTranslation();
  const toast = useToast();
  const grade = useGrade();
  const saveError = useSaveError(grade.error);
  const schema = gradeSchema(maxMarks);
  const { control, handleSubmit, setValue } = useForm<
    GradeForm,
    unknown,
    z.output<typeof schema>
  >({
    resolver: zodResolver(schema),
    defaultValues: {
      marks: row.marks === null ? '' : formatMarks(row.marks),
      reply: row.reply ?? '',
    },
  });
  const marks = useWatch({ control, name: 'marks' });
  const current = Number(marks) || 0;
  const setMarks = (value: number) =>
    setValue('marks', formatMarks(Math.min(maxMarks, Math.max(0, value))), {
      shouldValidate: true,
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

  const who = (
    <View className="flex-row items-center gap-3">
      <Avatar name={row.fullName} size="md" />
      <View className="min-w-0 flex-1">
        <Text variant="bodyStrong" className="font-bold" numberOfLines={1}>
          {row.fullName}
        </Text>
        <Text variant="small" tone="muted">
          {row.submittedAt
            ? t('assignments.submittedOn', { when: turnedInAt(row.submittedAt) })
            : ''}
        </Text>
      </View>
      {row.late ? (
        <StatusLabel status="late" label={t('assignments.late')} />
      ) : (
        <StatusLabel status="upcoming" label={t('assignments.status.submitted')} />
      )}
    </View>
  );

  const answer = (
    <Card tone="subtle" className={wide ? 'min-h-24 flex-1 gap-3' : 'gap-3'}>
      {row.note ? <Text>“{row.note}”</Text> : null}
      {row.files.length === 0 ? (
        <View className="items-center gap-2 py-8">
          <Icon icon={FileText} size={44} tone="muted" />
        </View>
      ) : (
        row.files.map((file, index) => (
          <FileViewer
            key={file.id}
            fileId={file.id}
            label={t('assignments.answerFile', { number: index + 1 })}
          />
        ))
      )}
    </Card>
  );

  const marksCard = canGrade ? (
    <Card className="gap-3">
      <View className="flex-row items-center justify-between">
        <Text variant="heading">{t('assignments.teacher.marks')}</Text>
        <Text variant="caption" tone="muted">
          {t('assignments.outOf', { max: maxMarks })}
        </Text>
      </View>
      <View className="flex-row items-end gap-3">
        <RoundButton
          label={t('assignments.teacher.less')}
          icon={Minus}
          onPress={() => setMarks(current - 1)}
        />
        <View className="min-w-0 flex-1">
          <FormTextField
            control={control}
            name="marks"
            label={t('assignments.marks', { max: maxMarks })}
            keyboardType="decimal-pad"
            maxLength={6}
          />
        </View>
        <RoundButton
          label={t('assignments.teacher.more')}
          icon={Plus}
          yellow
          onPress={() => setMarks(current + 1)}
        />
      </View>
      <ChoiceChips
        label={t('assignments.teacher.quick')}
        options={quickMarks(maxMarks).map((value) => ({
          value: formatMarks(value),
          label: formatMarks(value),
        }))}
        value={marks}
        onChange={(value) => setMarks(Number(value))}
      />
    </Card>
  ) : row.marks !== null ? (
    <Card>
      <Text>
        {t('assignments.status.graded', { marks: formatMarks(row.marks), max: maxMarks })}
        {row.reply ? ` · ${row.reply}` : ''}
      </Text>
    </Card>
  ) : null;

  const reply = canGrade ? (
    <FormTextField
      control={control}
      name="reply"
      label={t('assignments.reply')}
      multiline
      maxLength={1000}
    />
  ) : null;

  const error = saveError ? (
    <Text tone="error" accessibilityRole="alert">
      {saveError}
    </Text>
  ) : null;

  const save = canGrade ? (
    <Button
      label={t('assignments.saveGrade')}
      icon={Check}
      size={wide ? 'lg' : 'md'}
      loading={grade.isPending}
      className={wide ? undefined : 'flex-1'}
      fullWidth={wide}
      onPress={() => void onSave()}
    />
  ) : null;

  if (wide) {
    return (
      <View className="gap-3">
        {who}
        <View className="flex-row items-stretch gap-4">
          <View className="min-w-0 flex-1">{answer}</View>
          <View className="min-w-0 flex-1 gap-3">
            {marksCard}
            {reply}
            {error}
            {save}
          </View>
        </View>
      </View>
    );
  }

  return (
    <View className="gap-3">
      {who}
      {answer}
      {marksCard}
      {reply}
      {error}
      <View className="flex-row gap-2.5">
        {onPrevious ? (
          <Pressable
            accessibilityRole="button"
            accessibilityLabel={t('assignments.teacher.previous')}
            onPress={onPrevious}
            className="min-h-12 items-center justify-center rounded-xl border border-strong bg-surface px-5 hover:bg-subtle active:bg-subtle"
          >
            <Icon icon={ChevronLeft} size={20} />
          </Pressable>
        ) : null}
        {save}
      </View>
    </View>
  );
}

/** Canvas round − / + buttons beside the marks (44, grey or yellow). */
function RoundButton({
  label,
  icon,
  yellow = false,
  onPress,
}: {
  label: string;
  icon: typeof Plus;
  yellow?: boolean;
  onPress: () => void;
}) {
  return (
    <Pressable
      accessibilityRole="button"
      accessibilityLabel={label}
      onPress={onPress}
      className={`mb-0.5 h-12 w-12 items-center justify-center rounded-full ${yellow ? 'bg-accent' : 'bg-subtle'}`}
    >
      <Icon icon={icon} size={20} tone={yellow ? 'onAccent' : 'primary'} />
    </Pressable>
  );
}
