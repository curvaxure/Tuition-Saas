import { router, useLocalSearchParams } from 'expo-router';
import { Check, Clock, Send, X } from 'lucide-react-native';
import { useState } from 'react';
import { useTranslation } from 'react-i18next';
import { Pressable, View } from 'react-native';

import { QueryView } from '@/components/editor';
import { isGone } from '@/lib/errors';
import { useSaveError } from '@/components/formFields';
import {
  Banner,
  Button,
  Card,
  EmptyState,
  Icon,
  ProgressBar,
  Text,
  TextField,
  useToast,
} from '@/components/ui';
import { dueWhen } from '@/features/assignments/AssignmentsTab';
import { formatMarks } from '@/features/assignments/schema';
import { PageHeader, StickyBar, StudentBody } from '@/features/student/parts';
import { cn } from '@/lib/cn';
import { useFeature } from '@/lib/useFeature';
import type { AttemptView, QuizDetail, QuizQuestion } from '@/services/quizzesApi';

import { useQuiz, useQuizAttempt, useSubmitQuiz } from './queries';

const letter = (index: number) => String.fromCharCode(65 + index);
const totalOf = (quiz: QuizDetail) => quiz.questions.reduce((sum, q) => sum + q.marks, 0);

/**
 * A student's quiz (canvas S-Quiz): one question at a time with the
 * progress bar, the options as large cards with a letter, Skip and Next;
 * the last question submits (once). After submitting: the score and the
 * answers; the right ones show once the quiz closes.
 */
export function StudentQuizScreen() {
  const { t } = useTranslation();
  const enabled = useFeature('quizzes');
  const { id = '' } = useLocalSearchParams<{ id: string }>();
  const quiz = useQuiz(enabled ? id : '');
  const data = quiz.data;
  const goBack = () =>
    router.canGoBack() ? router.back() : router.replace('/student/classroom' as never);
  if (!enabled) {
    return (
      <StudentBody reading>
        <EmptyState icon={X} message={t('errors.featureOff')} />
      </StudentBody>
    );
  }
  return (
    <QueryView
      pending={quiz.isPending}
      error={quiz.isError}
      onRetry={() => void quiz.refetch()}
      gone={isGone(quiz.error)}
      onBack={goBack}
    >
      {!data ? (
        <StudentBody reading>
          <EmptyState
            icon={X}
            message={t('quizzes.notFound')}
            actionLabel={t('shell.back')}
            onAction={goBack}
          />
        </StudentBody>
      ) : data.attempted > 0 ? (
        <Submitted quiz={data} />
      ) : data.closed ? (
        <StudentBody reading>
          <PageHeader
            title={t('quizzes.student.title')}
            sub={data.title}
            fallback="/student/classroom"
          />
          <Banner tone="info" message={t('quizzes.closedMissed')} />
        </StudentBody>
      ) : (
        <TakeQuiz quiz={data} />
      )}
    </QueryView>
  );
}

function TakeQuiz({ quiz }: { quiz: QuizDetail }) {
  const { t } = useTranslation();
  const toast = useToast();
  const submit = useSubmitQuiz();
  const saveError = useSaveError(submit.error);
  const [index, setIndex] = useState(0);
  const [choices, setChoices] = useState<Record<string, number>>({});
  const [texts, setTexts] = useState<Record<string, string>>({});
  const [confirming, setConfirming] = useState(false);
  const count = quiz.questions.length;
  const question = quiz.questions[index];
  const last = index >= count - 1;
  const unanswered = quiz.questions.filter((q) =>
    q.kind === 'mcq' ? choices[q.id] === undefined : !(texts[q.id] ?? '').trim(),
  ).length;

  const send = () =>
    submit.mutate(
      {
        quizId: quiz.id,
        answers: quiz.questions.map((q) =>
          q.kind === 'mcq'
            ? { questionId: q.id, choice: choices[q.id] ?? null }
            : { questionId: q.id, text: (texts[q.id] ?? '').trim() },
        ),
      },
      { onSuccess: () => toast.show(t('quizzes.submitted'), 'success') },
    );
  const next = () => (last ? setConfirming(true) : setIndex(index + 1));

  if (!question) {
    return (
      <StudentBody reading>
        <Banner tone="info" message={t('quizzes.noQuestions')} />
      </StudentBody>
    );
  }

  return (
    <View className="flex-1">
      <StudentBody reading>
        <View>
          <PageHeader
            title={t('quizzes.student.title')}
            sub={quiz.title}
            fallback="/student/classroom"
          />
          <View className="mt-1 flex-row items-center justify-between gap-2">
            <Text variant="caption" tone="muted">
              {t('quizzes.student.questionOf', { number: index + 1, count })}
            </Text>
            <View className="flex-row items-center gap-1">
              <Icon icon={Clock} size={16} tone="muted" />
              <Text variant="caption" tone="muted">
                {t('quizzes.closes', { when: dueWhen(quiz.closesAt) })}
              </Text>
            </View>
          </View>
          <View className="mt-2">
            <ProgressBar
              value={(index + 1) / count}
              tone="accent"
              label={t('quizzes.student.progress')}
            />
          </View>
        </View>
        {index === 0 ? <Banner tone="info" message={t('quizzes.onceOnly')} /> : null}
        <Card tone="accentSoft">
          <Text variant="caption" tone="secondary">
            {t('quizzes.marksCount', { count: question.marks })}
          </Text>
          <Text className="font-semibold text-title">{question.prompt}</Text>
        </Card>
        {question.kind === 'mcq' ? (
          <Options
            question={question}
            picked={choices[question.id]}
            onPick={(value) => setChoices((c) => ({ ...c, [question.id]: value }))}
          />
        ) : (
          <TextField
            label={t('quizzes.yourAnswer', { number: question.position })}
            value={texts[question.id] ?? ''}
            onChangeText={(text) => setTexts((m) => ({ ...m, [question.id]: text }))}
            multiline
            maxLength={2000}
          />
        )}
        {saveError ? (
          <Text tone="error" accessibilityRole="alert">
            {saveError}
          </Text>
        ) : null}
        {confirming ? (
          <Card>
            <Text>
              {unanswered > 0
                ? t('quizzes.submitConfirmBlank', { count: unanswered })
                : t('quizzes.submitConfirm')}
            </Text>
            <View className="flex-row flex-wrap gap-2">
              <Button
                label={t('quizzes.submitYes')}
                icon={Send}
                loading={submit.isPending}
                onPress={send}
              />
              <Button
                label={t('quizzes.keepAnswering')}
                variant="ghost"
                disabled={submit.isPending}
                onPress={() => setConfirming(false)}
              />
            </View>
          </Card>
        ) : null}
      </StudentBody>
      <StickyBar>
        {index > 0 ? (
          <Button
            label={t('quizzes.student.back')}
            variant="outline"
            onPress={() => {
              setConfirming(false);
              setIndex(index - 1);
            }}
          />
        ) : null}
        {!last ? (
          <Button label={t('quizzes.student.skip')} variant="outline" onPress={next} />
        ) : null}
        <Button
          label={last ? t('quizzes.submit') : t('quizzes.student.next')}
          icon={last ? Send : undefined}
          className="flex-1"
          disabled={confirming}
          onPress={next}
        />
      </StickyBar>
    </View>
  );
}

/** Canvas S-Quiz options: cards with a 34 px letter tile; the picked one ink-edged. */
function Options({
  question,
  picked,
  onPick,
}: {
  question: QuizQuestion;
  picked: number | undefined;
  onPick: (value: number) => void;
}) {
  return (
    <View className="gap-3" accessibilityRole="radiogroup">
      {question.options.map((text, index) => {
        const on = picked === index + 1;
        return (
          <Pressable
            key={index}
            accessibilityRole="radio"
            aria-checked={on}
            accessibilityLabel={`${letter(index)}. ${text}`}
            onPress={() => onPick(index + 1)}
            className={cn(
              'flex-row items-center gap-3 rounded-card border-2 p-4',
              on ? 'border-ink bg-accent-soft' : 'border-default bg-surface hover:bg-subtle',
            )}
          >
            <View
              aria-hidden
              className={cn(
                'h-9 w-9 items-center justify-center rounded-lg',
                on ? 'bg-accent' : 'bg-subtle',
              )}
            >
              <Text tone={on ? 'onAccent' : 'primary'} className="font-extrabold">
                {letter(index)}
              </Text>
            </View>
            <Text className="min-w-0 flex-1 font-semibold text-lead">{text}</Text>
          </Pressable>
        );
      })}
    </View>
  );
}

function Submitted({ quiz }: { quiz: QuizDetail }) {
  const mine = useQuizAttempt(quiz.id, null, true);
  return (
    <StudentBody reading>
      <QueryView pending={mine.isPending} error={mine.isError} onRetry={() => void mine.refetch()}>
        {mine.data ? <Result quiz={quiz} attempt={mine.data} /> : null}
      </QueryView>
    </StudentBody>
  );
}

function Result({ quiz, attempt }: { quiz: QuizDetail; attempt: AttemptView }) {
  const { t } = useTranslation();
  const total = totalOf(quiz);
  return (
    <>
      <PageHeader
        title={t('quizzes.student.title')}
        sub={quiz.title}
        fallback="/student/classroom"
      />
      <Card tone={attempt.marks !== null ? 'success' : 'default'}>
        <Text variant="heading">
          {attempt.marks !== null
            ? t('quizzes.yourScore', { marks: formatMarks(attempt.marks), max: total })
            : t('quizzes.status.waitingMarks')}
        </Text>
        <Text variant="small" tone="secondary">
          {t('quizzes.submittedOn', { when: dueWhen(attempt.submittedAt) })}
        </Text>
        {attempt.reply ? <Text>{t('quizzes.teacherReply', { reply: attempt.reply })}</Text> : null}
        {quiz.closed ? null : (
          <Text variant="small" tone="muted">
            {t('quizzes.answersAfterClose', { when: dueWhen(quiz.closesAt) })}
          </Text>
        )}
      </Card>
      {attempt.answers.map((answer) => (
        <Card key={answer.questionId}>
          <Text variant="small" tone="muted">
            {`Q${answer.position} · ${t('quizzes.marksCount', { count: answer.maxMarks })}`}
          </Text>
          <Text variant="bodyStrong">{answer.prompt}</Text>
          {answer.kind === 'mcq' ? (
            answer.options.map((text, index) => {
              const right = answer.correct === index + 1;
              const chosen = answer.choice === index + 1;
              return (
                <View key={index} className="flex-row items-center gap-2">
                  <View className="w-5">
                    {right ? <Icon icon={Check} size={16} tone="success" /> : null}
                  </View>
                  <Text
                    className="min-w-0 flex-1"
                    variant={chosen ? 'bodyStrong' : 'body'}
                    tone={right ? 'success' : 'primary'}
                  >
                    {`${letter(index)}. ${text}${chosen ? ` (${t('quizzes.chosen')})` : ''}`}
                  </Text>
                </View>
              );
            })
          ) : (
            <Text tone={answer.text ? 'primary' : 'secondary'}>
              {answer.text ?? t('quizzes.notAnswered')}
            </Text>
          )}
          {quiz.closed ? (
            <Text variant="small" tone="secondary">
              {answer.marks === null
                ? t('quizzes.waitingMarksShort')
                : t('quizzes.gotMarks', {
                    marks: formatMarks(answer.marks),
                    max: answer.maxMarks,
                  })}
            </Text>
          ) : null}
        </Card>
      ))}
    </>
  );
}
