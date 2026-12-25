// Build a new quiz or change one, drawn to the canvas boards T-QuizNew and
// W-T-QuizNew: title, closing date and time, "Questions · N" as cards
// (cap line "Q1 · Multiple choice · 1 marks", the question in bold, the
// options with the right one filled; the pencil opens it in place), the
// two outline "Multiple choice" / "Written" buttons, and the foot with
// Save draft and "Publish to 9A" (asks first). Web: a "Quiz" card and the
// question cards beside a "Summary" card. Shown in place where the quiz
// lives (class page, quiz page, quizzes list).
import { zodResolver } from '@hookform/resolvers/zod';
import { ArrowDown, ArrowUp, Check, Pencil, Plus, Send, Trash2, X } from 'lucide-react-native';
import { useState } from 'react';
import {
  Controller,
  useFieldArray,
  useForm,
  useWatch,
  type Control,
  type UseFormSetValue,
} from 'react-hook-form';
import { useTranslation } from 'react-i18next';
import { View } from 'react-native';
import type { z } from 'zod';

import { FormDateField, FormSelect, FormTextField, useSaveError } from '@/components/formFields';
import { Banner, Button, Card, IconButton, RadioGroup, Text, useToast } from '@/components/ui';
import { DUE_TIMES } from '@/features/assignments/schema';
import {
  FieldHalf,
  FieldPair,
  FormColumns,
  FormHead,
  FormSection,
} from '@/features/teacher/formParts';
import { useWide } from '@/features/teacher/parts';
import { cn } from '@/lib/cn';
import { addDays, formatIstTime, istClock, istDate, istInstant, todayIst } from '@/lib/dates';
import type { QuizDetail } from '@/services/quizzesApi';

import { usePublishQuiz, useSaveQuiz } from './queries';
import { newQuestion, quizSchema, type QuizForm } from './schema';

interface Target {
  branchId: string;
  batchId: string;
  subjectId: string;
}

const MAX_OPTIONS = 6;
const MAX_QUESTIONS = 50;

type FormControl = Control<QuizForm, unknown, z.output<typeof quizSchema>>;

/** Build a new quiz (saved as a draft) or change one. */
export function QuizEditor({
  target,
  quiz,
  onDone,
  batchName,
  subjectName,
}: {
  target: Target;
  /** Null builds a new one. */
  quiz: QuizDetail | null;
  /** Called with the quiz id after saving, or null on cancel. */
  onDone: (id: string | null) => void;
  /** The class, for the head ("9A · Maths") and "Publish to 9A". */
  batchName?: string;
  subjectName?: string;
}) {
  const { t } = useTranslation();
  const toast = useToast();
  const wide = useWide();
  const save = useSaveQuiz();
  const publish = usePublishQuiz();
  const saveError = useSaveError(save.error ?? publish.error);
  const locked = (quiz?.attempted ?? 0) > 0;
  const isDraft = quiz === null || quiz.status === 'draft';
  const batch = batchName ?? quiz?.batchName;
  const subject = subjectName ?? quiz?.subjectName;
  const sub = batch && subject ? `${batch} · ${subject}` : batch;
  const closeClock = quiz ? istClock(quiz.closesAt) : '20:00';
  const [open, setOpen] = useState<number | null>(quiz ? null : 0);
  const [confirming, setConfirming] = useState(false);
  const { control, handleSubmit, setValue, trigger } = useForm<
    QuizForm,
    unknown,
    z.output<typeof quizSchema>
  >({
    resolver: zodResolver(quizSchema),
    defaultValues: {
      title: quiz?.title ?? '',
      instructions: quiz?.instructions ?? '',
      closesOn: quiz ? istDate(quiz.closesAt) : addDays(todayIst(), 3),
      closesTime: closeClock,
      // Locked questions are not edited (or checked) here.
      questions: locked
        ? []
        : quiz
          ? quiz.questions.map((q) => ({
              kind: q.kind,
              prompt: q.prompt,
              options: q.options.map((text) => ({ text })),
              correct: q.correct === null ? null : q.correct - 1,
              marks: String(q.marks),
            }))
          : [newQuestion('mcq')],
    },
  });
  const questions = useFieldArray({ control, name: 'questions' });
  const watched = useWatch({ control, name: 'questions' });
  const title = useWatch({ control, name: 'title' });
  const total = watched.reduce((sum, q) => sum + (Number(q.marks) || 0), 0);
  const count = locked ? (quiz?.questions.length ?? 0) : questions.fields.length;
  const times = DUE_TIMES.includes(closeClock) ? DUE_TIMES : [...DUE_TIMES, closeClock].sort();
  const busy = save.isPending || publish.isPending;

  const submit = (andPublish: boolean) =>
    handleSubmit(
      (values) =>
        save.mutate(
          {
            id: quiz?.id ?? null,
            batchId: target.batchId,
            subjectId: target.subjectId,
            title: values.title,
            instructions: values.instructions,
            closesAt: istInstant(values.closesOn, values.closesTime),
            questions: locked
              ? null
              : values.questions.map((q) =>
                  q.kind === 'mcq'
                    ? {
                        kind: q.kind,
                        prompt: q.prompt,
                        options: q.options.map((option) => option.text),
                        correct: (q.correct ?? 0) + 1,
                        marks: Number(q.marks),
                      }
                    : { kind: q.kind, prompt: q.prompt, marks: Number(q.marks) },
                ),
          },
          {
            onSuccess: (id) => {
              if (!andPublish) {
                toast.show(quiz ? t('quizzes.saved') : t('quizzes.draftSaved'), 'success');
                onDone(id);
                return;
              }
              publish.mutate(id, {
                onSuccess: () => {
                  toast.show(
                    batch ? t('teacherForms.published', { batch }) : t('quizzes.published'),
                    'success',
                  );
                  onDone(id);
                },
                onError: () => setConfirming(false),
              });
            },
            onError: () => setConfirming(false),
          },
        ),
      // A question with a mistake opens so the message shows.
      (errors) => {
        setConfirming(false);
        const bad = errors.questions;
        if (Array.isArray(bad)) {
          const first = bad.findIndex((entry) => entry);
          if (first >= 0) setOpen(first);
        }
      },
    )();

  const add = (kind: 'mcq' | 'written') => {
    questions.append(newQuestion(kind));
    setOpen(questions.fields.length);
  };

  const quizCard = (
    <FormSection title={t('teacherForms.quiz')}>
      <FormTextField control={control} name="title" label={t('quizzes.title')} maxLength={120} />
      <FormTextField
        control={control}
        name="instructions"
        label={t('quizzes.instructions')}
        multiline
        maxLength={2000}
      />
      <FieldPair>
        <FieldHalf>
          <FormDateField control={control} name="closesOn" label={t('teacherForms.closes')} />
        </FieldHalf>
        <FieldHalf>
          <FormSelect
            control={control}
            name="closesTime"
            label={t('teacherForms.closesAt')}
            options={times.map((clock) => ({
              value: clock,
              label: formatIstTime(istInstant('2026-01-01', clock)),
            }))}
          />
        </FieldHalf>
      </FieldPair>
    </FormSection>
  );

  const questionList = locked ? (
    <Banner tone="info" message={t('quizzes.locked')} />
  ) : (
    <View className="gap-3">
      {wide ? null : (
        <Text variant="eyebrow" tone="muted" className="pt-1">
          {t('teacherForms.questions', { count })}
        </Text>
      )}
      {questions.fields.map((field, index) => (
        <QuestionCard
          key={field.id}
          control={control}
          setValue={setValue}
          index={index}
          count={questions.fields.length}
          open={open === index}
          onOpen={() => setOpen(index)}
          onClose={() => {
            void trigger(`questions.${index}`).then((ok) => {
              if (ok) setOpen(null);
            });
          }}
          onRemove={() => {
            questions.remove(index);
            setOpen(null);
          }}
          onMove={(to) => {
            questions.move(index, to);
            setOpen(open === index ? to : open);
          }}
        />
      ))}
      {questions.fields.length < MAX_QUESTIONS ? (
        <View className={cn('flex-row gap-2.5', wide ? undefined : 'w-full')}>
          <Button
            label={t('teacherForms.addMcq')}
            icon={Plus}
            variant="outline"
            className={wide ? undefined : 'flex-1'}
            onPress={() => add('mcq')}
          />
          <Button
            label={t('teacherForms.addWritten')}
            icon={Plus}
            variant="outline"
            className={wide ? undefined : 'flex-1'}
            onPress={() => add('written')}
          />
        </View>
      ) : null}
      {wide ? null : (
        <Text variant="small" tone="muted">
          {t('teacherForms.marksHint')}
        </Text>
      )}
    </View>
  );

  const summary = wide ? (
    <Card className="gap-3.5">
      <Text variant="heading">{t('teacherForms.summary')}</Text>
      <SummaryLine label={t('teacherForms.questionsLabel')} value={String(count)} />
      <SummaryLine label={t('teacherForms.totalMarks')} value={String(total)} />
      <Text variant="small" tone="muted">
        {t('teacherForms.marksHint')}
      </Text>
    </Card>
  ) : null;

  const foot = (
    <View className="gap-2.5">
      {saveError ? (
        <Text tone="error" accessibilityRole="alert" accessibilityLiveRegion="polite">
          {saveError}
        </Text>
      ) : null}
      {confirming ? <Text>{t('quizzes.publishConfirm', { title })}</Text> : null}
      <View
        className={
          wide ? 'flex-row justify-end gap-2.5' : 'flex-row gap-2.5 border-t border-default pt-3'
        }
      >
        {confirming ? (
          <Button
            label={t('setup.cancel')}
            variant="outline"
            disabled={busy}
            onPress={() => setConfirming(false)}
          />
        ) : isDraft ? (
          <Button
            label={t('teacherForms.saveDraft')}
            variant="outline"
            loading={save.isPending && !publish.isPending && !confirming}
            disabled={busy}
            onPress={() => submit(false)}
          />
        ) : (
          <Button
            label={t('setup.cancel')}
            variant="outline"
            disabled={busy}
            onPress={() => onDone(null)}
          />
        )}
        {isDraft ? (
          <Button
            label={
              confirming
                ? t('quizzes.publishYes')
                : batch
                  ? t('teacherForms.publishTo', { batch })
                  : t('teacherForms.publish')
            }
            icon={Send}
            loading={confirming && busy}
            disabled={count === 0 || (busy && !confirming)}
            className={wide ? undefined : 'flex-1'}
            onPress={() => (confirming ? submit(true) : setConfirming(true))}
          />
        ) : (
          <Button
            label={t('setup.save')}
            loading={save.isPending}
            className={wide ? undefined : 'flex-1'}
            onPress={() => submit(false)}
          />
        )}
      </View>
      {isDraft && !confirming ? (
        <View className={wide ? 'flex-row justify-end' : 'flex-row'}>
          <Button
            label={t('setup.cancel')}
            variant="ghost"
            size="sm"
            disabled={busy}
            onPress={() => onDone(null)}
          />
        </View>
      ) : null}
    </View>
  );

  return (
    <View className="w-full gap-3 tablet:gap-4">
      <FormHead title={quiz ? t('quizzes.editTitle') : t('quizzes.newTitle')} sub={sub} />
      <FormColumns
        main={
          <>
            {quizCard}
            {questionList}
          </>
        }
        side={
          <>
            {summary}
            {wide ? foot : null}
          </>
        }
      />
      {wide ? null : foot}
    </View>
  );
}

function SummaryLine({ label, value }: { label: string; value: string }) {
  return (
    <View className="flex-row items-center justify-between">
      <Text>{label}</Text>
      <Text variant="bodyStrong" numeric>
        {value}
      </Text>
    </View>
  );
}

/**
 * One question: closed, the canvas card (cap line, the question in bold,
 * the options with the right one filled; two columns on web); open, the
 * fields to change it, with move, remove and Done.
 */
function QuestionCard({
  control,
  setValue,
  index,
  count,
  open,
  onOpen,
  onClose,
  onRemove,
  onMove,
}: {
  control: FormControl;
  setValue: UseFormSetValue<QuizForm>;
  index: number;
  count: number;
  open: boolean;
  onOpen: () => void;
  onClose: () => void;
  onRemove: () => void;
  onMove: (to: number) => void;
}) {
  const { t } = useTranslation();
  const wide = useWide();
  const question = useWatch({ control, name: `questions.${index}` });
  const number = index + 1;
  const kindLabel = t(`teacherForms.kind.${question.kind}`);
  const marks = Number(question.marks) || 0;
  const cap =
    marks === 1
      ? t('teacherForms.questionCapOne', { number, kind: kindLabel })
      : t('teacherForms.questionCap', { number, kind: kindLabel, marks });

  if (!open)
    return (
      <Card className="gap-2.5">
        <View className="flex-row items-center justify-between gap-2">
          <Text variant="caption" tone="muted" className="flex-1">
            {cap}
          </Text>
          <IconButton
            icon={Pencil}
            size={18}
            accessibilityLabel={t('teacherForms.editQuestion', { number })}
            onPress={onOpen}
            className="-my-2 -mr-2"
          />
        </View>
        <Text
          variant="bodyStrong"
          className="font-bold"
          tone={question.prompt ? undefined : 'muted'}
        >
          {question.prompt || t('teacherForms.noPrompt')}
        </Text>
        {question.kind === 'mcq' ? (
          <View className={cn('gap-1.5', wide && 'flex-row flex-wrap gap-y-2')}>
            {question.options.map((option, optionIndex) => (
              <View
                key={optionIndex}
                className={cn('flex-row items-center gap-2', wide && 'w-1/2 pr-2')}
              >
                <View
                  className={cn(
                    'h-5.5 w-5.5 items-center justify-center rounded-full border-2 bg-surface',
                    question.correct === optionIndex ? 'border-ink' : 'border-strong',
                  )}
                >
                  {question.correct === optionIndex ? (
                    <View className="h-2.5 w-2.5 rounded-full bg-ink" />
                  ) : null}
                </View>
                <Text variant="small" tone="secondary" className="min-w-0 flex-1">
                  {option.text ||
                    t('quizzes.optionShort', {
                      letter: String.fromCharCode(65 + optionIndex),
                    })}
                </Text>
              </View>
            ))}
          </View>
        ) : null}
      </Card>
    );

  return (
    <Card className="gap-3">
      <View className="flex-row items-center gap-1">
        <Text variant="caption" tone="muted" className="flex-1">
          {cap}
        </Text>
        <IconButton
          icon={ArrowUp}
          accessibilityLabel={t('quizzes.moveUp', { number })}
          disabled={index === 0}
          onPress={() => onMove(index - 1)}
        />
        <IconButton
          icon={ArrowDown}
          accessibilityLabel={t('quizzes.moveDown', { number })}
          disabled={index === count - 1}
          onPress={() => onMove(index + 1)}
        />
        <IconButton
          icon={Trash2}
          accessibilityLabel={t('quizzes.removeQuestion', { number })}
          onPress={onRemove}
        />
      </View>
      <QuestionFields control={control} setValue={setValue} index={index} />
      <View className="flex-row justify-end">
        <Button
          label={t('teacherForms.doneQuestion')}
          icon={Check}
          variant="outline"
          size="sm"
          onPress={onClose}
        />
      </View>
    </Card>
  );
}

function QuestionFields({
  control,
  setValue,
  index,
}: {
  control: FormControl;
  setValue: UseFormSetValue<QuizForm>;
  index: number;
}) {
  const { t } = useTranslation();
  const options = useFieldArray({ control, name: `questions.${index}.options` });
  const kind = useWatch({ control, name: `questions.${index}.kind` });
  const correct = useWatch({ control, name: `questions.${index}.correct` });

  return (
    <>
      <FormTextField
        control={control}
        name={`questions.${index}.prompt`}
        label={t('quizzes.prompt')}
        multiline
        maxLength={1000}
      />
      {kind === 'mcq' ? (
        <View className="gap-2">
          {options.fields.map((field, optionIndex) => (
            <View key={field.id} className="flex-row items-end gap-1">
              <View className="min-w-0 flex-1">
                <FormTextField
                  control={control}
                  name={`questions.${index}.options.${optionIndex}.text`}
                  label={t('quizzes.option', { letter: String.fromCharCode(65 + optionIndex) })}
                  maxLength={200}
                />
              </View>
              {options.fields.length > 2 ? (
                <IconButton
                  icon={X}
                  accessibilityLabel={t('quizzes.removeOption', {
                    letter: String.fromCharCode(65 + optionIndex),
                  })}
                  onPress={() => {
                    if (correct === optionIndex) setValue(`questions.${index}.correct`, null);
                    else if (correct !== null && correct > optionIndex)
                      setValue(`questions.${index}.correct`, correct - 1);
                    options.remove(optionIndex);
                  }}
                />
              ) : null}
            </View>
          ))}
          {options.fields.length < MAX_OPTIONS ? (
            <View className="flex-row">
              <Button
                label={t('quizzes.addOption')}
                icon={Plus}
                variant="ghost"
                onPress={() => options.append({ text: '' })}
              />
            </View>
          ) : null}
          <Controller
            control={control}
            name={`questions.${index}.correct`}
            render={({ field, fieldState }) => (
              <RadioGroup
                label={t('quizzes.rightOption')}
                value={
                  field.value === null || field.value === undefined
                    ? undefined
                    : String(field.value)
                }
                onChange={(value) => field.onChange(Number(value))}
                options={options.fields.map((_, optionIndex) => ({
                  value: String(optionIndex),
                  label: t('quizzes.optionShort', {
                    letter: String.fromCharCode(65 + optionIndex),
                  }),
                }))}
                error={fieldState.error?.message ? t(fieldState.error.message as never) : undefined}
              />
            )}
          />
          <OptionsError control={control} index={index} />
        </View>
      ) : null}
      <View className="tablet:w-preview">
        <FormTextField
          control={control}
          name={`questions.${index}.marks`}
          label={t('quizzes.marks')}
          keyboardType="number-pad"
          maxLength={3}
        />
      </View>
    </>
  );
}

/** The options check sits on the array, which has no field of its own. */
function OptionsError({ control, index }: { control: FormControl; index: number }) {
  const { t } = useTranslation();
  return (
    <Controller
      control={control}
      name={`questions.${index}.options`}
      render={({ fieldState }) => {
        const message = fieldState.error?.message ?? fieldState.error?.root?.message;
        return message ? (
          <Text variant="small" tone="error" accessibilityRole="alert">
            {t(message as never)}
          </Text>
        ) : (
          <></>
        );
      }}
    />
  );
}
