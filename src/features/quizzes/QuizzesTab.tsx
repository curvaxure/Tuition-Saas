import { zodResolver } from '@hookform/resolvers/zod';
import { router } from 'expo-router';
import { ArrowDown, ArrowUp, ListChecks, Plus, Trash2, X } from 'lucide-react-native';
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

import { EditorCard, QueryView } from '@/components/editor';
import { FilterButton } from '@/components/filterButton';
import { ListSearch } from '@/components/listSearch';
import { FormDateField, FormSelect, FormTextField, useSaveError } from '@/components/formFields';
import {
  Banner,
  Button,
  Card,
  EmptyState,
  IconButton,
  ListItem,
  RadioGroup,
  StatusLabel,
  Text,
  useToast,
} from '@/components/ui';
import { dueWhen } from '@/features/assignments/AssignmentsTab';
import { DUE_TIMES, formatMarks } from '@/features/assignments/schema';
import { CONTENT_FOLDER, type ContentSection } from '@/features/content/ContentHomeScreen';
import { addDays, formatIstTime, istClock, istDate, istInstant, todayIst } from '@/lib/dates';
import { matchesText } from '@/lib/search';
import type { QuizDetail, QuizRow } from '@/services/quizzesApi';

import { useQuizzes, useSaveQuiz } from './queries';
import { newQuestion, quizSchema, type QuizForm } from './schema';

interface Target {
  branchId: string;
  batchId: string;
  subjectId: string;
}

const MAX_OPTIONS = 6;

export const quizPath = (section: ContentSection, id: string) =>
  ({ pathname: `/${section}/${CONTENT_FOLDER[section]}/quiz/[id]`, params: { id } }) as never;

/** Draft, open or closed (staff); the student's own state (students). */
export function QuizStatus({
  row,
  section,
}: {
  row: Pick<QuizRow, 'status' | 'closesAt' | 'mySubmittedAt' | 'myMarks' | 'totalMarks'>;
  section: ContentSection;
}) {
  const { t } = useTranslation();
  const closed = row.closesAt < new Date().toISOString();
  if (section === 'student') {
    if (row.myMarks !== null)
      return (
        <StatusLabel
          status="approved"
          label={t('quizzes.status.score', {
            marks: formatMarks(row.myMarks),
            max: row.totalMarks,
          })}
        />
      );
    if (row.mySubmittedAt)
      return <StatusLabel status="pending" label={t('quizzes.status.waitingMarks')} />;
    return closed ? (
      <StatusLabel status="cancelled" label={t('quizzes.status.missed')} />
    ) : (
      <StatusLabel status="notSubmitted" label={t('quizzes.status.notAttempted')} />
    );
  }
  if (row.status === 'draft')
    return <StatusLabel status="upcoming" label={t('quizzes.status.draft')} />;
  return closed ? (
    <StatusLabel status="cancelled" label={t('quizzes.status.closed')} />
  ) : (
    <StatusLabel status="marked" label={t('quizzes.status.open')} />
  );
}

/** The Quizzes tab of a subject page (flag `quizzes`). */
export function QuizzesTab({
  section,
  target,
  canPost,
}: {
  section: ContentSection;
  target: Target | null;
  canPost: boolean;
}) {
  const { t } = useTranslation();
  const list = useQuizzes(target?.batchId ?? '', target?.subjectId ?? '');
  const [adding, setAdding] = useState(false);
  const [query, setQuery] = useState('');
  const [show, setShow] = useState<'all' | 'pending'>('all');
  const all = list.data ?? [];
  // "Pending": staff see attempts still to mark; students quizzes they can still take.
  const pending = (row: QuizRow) =>
    section === 'student'
      ? row.mySubmittedAt === null && row.closesAt > new Date().toISOString()
      : (row.toMark ?? 0) > 0;
  const rows = all.filter(
    (row) =>
      (show === 'all' || pending(row)) &&
      matchesText(query, [row.title, row.instructions, row.authorName]),
  );

  return (
    <View className="w-full gap-3">
      {canPost && !adding ? (
        <View className="flex-row">
          <Button
            label={t('quizzes.add')}
            icon={Plus}
            variant="secondary"
            onPress={() => setAdding(true)}
          />
        </View>
      ) : null}
      {adding && target ? (
        <QuizEditor
          target={target}
          quiz={null}
          onDone={(id) => {
            setAdding(false);
            if (id) router.push(quizPath(section, id));
          }}
        />
      ) : null}
      {all.length > 1 ? (
        <ListSearch
          value={query}
          onChangeText={setQuery}
          hint={t('quizzes.searchHint')}
          filter={
            <FilterButton
              title={t('quizzes.show')}
              value={show}
              onChange={setShow}
              options={[
                { value: 'all' as const, label: t('common.all') },
                {
                  value: 'pending' as const,
                  label: t(section === 'student' ? 'quizzes.toTake' : 'quizzes.needsMarks'),
                },
              ]}
            />
          }
        />
      ) : null}
      <QueryView pending={list.isPending} error={list.isError} onRetry={() => void list.refetch()}>
        {rows.length === 0 ? (
          <EmptyState
            icon={ListChecks}
            message={t(all.length ? 'common.noMatch' : 'quizzes.none')}
          />
        ) : (
          <Card padded={false} className="w-full max-w-reading gap-0">
            {rows.map((row, index) => (
              <ListItem
                key={row.id}
                icon={ListChecks}
                title={row.title}
                subtitle={[
                  t('quizzes.closes', { when: dueWhen(row.closesAt) }),
                  t('quizzes.questionCount', { count: row.questions, marks: row.totalMarks }),
                  section === 'student' || row.status === 'draft'
                    ? null
                    : t('quizzes.counts', {
                        attempted: row.attempted ?? 0,
                        students: row.students ?? 0,
                        toMark: row.toMark ?? 0,
                      }),
                ]
                  .filter(Boolean)
                  .join(' · ')}
                subtitleLines={2}
                right={<QuizStatus row={row} section={section} />}
                onPress={() => router.push(quizPath(section, row.id))}
                className={index < rows.length - 1 ? 'border-b border-default' : undefined}
              />
            ))}
          </Card>
        )}
      </QueryView>
    </View>
  );
}

/** Build a new quiz (saved as a draft) or change one. */
export function QuizEditor({
  target,
  quiz,
  onDone,
}: {
  target: Target;
  /** Null builds a new one. */
  quiz: QuizDetail | null;
  /** Called with the quiz id after saving, or null on cancel. */
  onDone: (id: string | null) => void;
}) {
  const { t } = useTranslation();
  const toast = useToast();
  const save = useSaveQuiz();
  const saveError = useSaveError(save.error);
  const locked = (quiz?.attempted ?? 0) > 0;
  const closeClock = quiz ? istClock(quiz.closesAt) : '20:00';
  const { control, handleSubmit, setValue } = useForm<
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
  const total = watched.reduce((sum, q) => sum + (Number(q.marks) || 0), 0);
  const times = DUE_TIMES.includes(closeClock) ? DUE_TIMES : [...DUE_TIMES, closeClock].sort();

  const onSave = handleSubmit((values) =>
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
          toast.show(quiz ? t('quizzes.saved') : t('quizzes.draftSaved'), 'success');
          onDone(id);
        },
      },
    ),
  );

  return (
    <EditorCard
      title={quiz ? t('quizzes.editTitle') : t('quizzes.newTitle')}
      onSave={() => void onSave()}
      onCancel={() => onDone(null)}
      saving={save.isPending}
      errorMessage={saveError}
      saveLabel={quiz ? undefined : t('quizzes.saveDraft')}
    >
      <FormTextField control={control} name="title" label={t('quizzes.title')} maxLength={120} />
      <FormTextField
        control={control}
        name="instructions"
        label={t('quizzes.instructions')}
        multiline
        maxLength={2000}
      />
      <View className="gap-4 tablet:flex-row">
        <FormDateField control={control} name="closesOn" label={t('quizzes.closesOn')} />
        <View className="tablet:flex-1">
          <FormSelect
            control={control}
            name="closesTime"
            label={t('quizzes.closesTime')}
            options={times.map((clock) => ({
              value: clock,
              label: formatIstTime(istInstant('2026-01-01', clock)),
            }))}
          />
        </View>
      </View>
      {locked ? (
        <Banner tone="info" message={t('quizzes.locked')} />
      ) : (
        <View className="gap-3">
          <Text variant="bodyStrong">
            {t('quizzes.questionsTotal', { count: questions.fields.length, marks: total })}
          </Text>
          {questions.fields.map((field, index) => (
            <QuestionEditor
              key={field.id}
              control={control}
              setValue={setValue}
              index={index}
              count={questions.fields.length}
              onRemove={() => questions.remove(index)}
              onMove={(to) => questions.move(index, to)}
            />
          ))}
          {questions.fields.length < 50 ? (
            <View className="flex-row flex-wrap gap-2">
              <Button
                label={t('quizzes.addMcq')}
                icon={Plus}
                variant="secondary"
                onPress={() => questions.append(newQuestion('mcq'))}
              />
              <Button
                label={t('quizzes.addWritten')}
                icon={Plus}
                variant="secondary"
                onPress={() => questions.append(newQuestion('written'))}
              />
            </View>
          ) : null}
        </View>
      )}
      {quiz ? null : (
        <Text variant="small" tone="muted">
          {t('quizzes.draftHint')}
        </Text>
      )}
    </EditorCard>
  );
}

function QuestionEditor({
  control,
  setValue,
  index,
  count,
  onRemove,
  onMove,
}: {
  control: Control<QuizForm, unknown, z.output<typeof quizSchema>>;
  setValue: UseFormSetValue<QuizForm>;
  index: number;
  count: number;
  onRemove: () => void;
  onMove: (to: number) => void;
}) {
  const { t } = useTranslation();
  const options = useFieldArray({ control, name: `questions.${index}.options` });
  const kind = useWatch({ control, name: `questions.${index}.kind` });
  const correct = useWatch({ control, name: `questions.${index}.correct` });
  const number = index + 1;

  return (
    <View className="gap-3 rounded-md border border-default p-3">
      <View className="flex-row items-center gap-1">
        <Text variant="bodyStrong" className="flex-1">
          {t(kind === 'mcq' ? 'quizzes.mcqNumber' : 'quizzes.writtenNumber', { number })}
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
      <View className="tablet:max-w-[200px]">
        <FormTextField
          control={control}
          name={`questions.${index}.marks`}
          label={t('quizzes.marks')}
          keyboardType="number-pad"
          maxLength={3}
        />
      </View>
    </View>
  );
}

/** The options check sits on the array, which has no field of its own. */
function OptionsError({
  control,
  index,
}: {
  control: Control<QuizForm, unknown, z.output<typeof quizSchema>>;
  index: number;
}) {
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
