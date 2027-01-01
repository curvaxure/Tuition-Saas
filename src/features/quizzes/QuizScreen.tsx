import { router, useLocalSearchParams } from 'expo-router';
import { Check, ChevronRight, Pencil, Send, X } from 'lucide-react-native';
import { useState } from 'react';
import { useTranslation } from 'react-i18next';
import { View } from 'react-native';

import { PageBody, QueryView } from '@/components/editor';
import { useSaveError } from '@/components/formFields';
import {
  Banner,
  Button,
  Card,
  EmptyState,
  Heading,
  Icon,
  ListItem,
  RadioGroup,
  StatusLabel,
  Text,
  TextField,
  useToast,
} from '@/components/ui';
import { dueWhen } from '@/features/assignments/AssignmentsTab';
import { formatMarks } from '@/features/assignments/schema';
import { DeleteButton } from '@/features/content/parts';
import { CONTENT_FOLDER, type ContentSection } from '@/features/content/ContentHomeScreen';
import { formatDate, istDate } from '@/lib/dates';
import { toAppError, isGone } from '@/lib/errors';
import { useFeature } from '@/lib/useFeature';
import { useShellHeader } from '@/features/shell/shellHeader';
import type {
  AttemptAnswer,
  AttemptRow,
  AttemptView,
  QuizDetail,
  QuizQuestion,
} from '@/services/quizzesApi';

import {
  useDeleteQuiz,
  useGradeAttempt,
  usePublishQuiz,
  useQuiz,
  useQuizAttempt,
  useQuizAttempts,
  useSubmitQuiz,
} from './queries';
import { QuizEditor, QuizStatus } from './QuizzesTab';
import { writtenMarksOk } from './schema';

const letter = (index: number) => String.fromCharCode(65 + index);
const totalOf = (quiz: QuizDetail) => quiz.questions.reduce((sum, q) => sum + q.marks, 0);

/**
 * One quiz. Staff see its questions, publish it, and mark the class's
 * written answers; a student takes it once and later sees the result
 * (the right options after the closing time).
 */
export function QuizScreen({ section }: { section: ContentSection }) {
  const { t } = useTranslation();
  const enabled = useFeature('quizzes');
  const { id = '' } = useLocalSearchParams<{ id: string }>();
  const quiz = useQuiz(enabled ? id : '');
  const [editing, setEditing] = useState(false);
  const data = quiz.data;
  const home = `/${section}/${CONTENT_FOLDER[section]}`;
  const goBack = () => {
    if (router.canGoBack()) router.back();
    else if (data)
      router.replace({
        pathname: `${home}/[batchId]/[subjectId]`,
        params: { batchId: data.batchId, subjectId: data.subjectId },
      } as never);
    else router.replace(home as never);
  };

  useShellHeader({
    title: t('quizzes.detailTitle'),
    subtitle: data?.subjectName,
    back: true,
    hideTabs: true,
  });

  return (
    <PageBody>
      {!enabled ? (
        <EmptyState icon={X} message={t('errors.featureOff')} />
      ) : (
        <QueryView
          pending={quiz.isPending}
          error={quiz.isError}
          onRetry={() => void quiz.refetch()}
          gone={isGone(quiz.error)}
          onBack={goBack}
        >
          {data ? (
            <>
              {editing ? (
                <View className="w-full max-w-reading">
                  <QuizEditor
                    target={{
                      branchId: data.branchId,
                      batchId: data.batchId,
                      subjectId: data.subjectId,
                    }}
                    quiz={data}
                    onDone={() => setEditing(false)}
                  />
                </View>
              ) : (
                <QuizCard
                  quiz={data}
                  section={section}
                  onEdit={
                    section !== 'student' && data.canEdit ? () => setEditing(true) : undefined
                  }
                  onDeleted={goBack}
                />
              )}
              {section === 'student' ? (
                <StudentPanel quiz={data} />
              ) : editing ? null : (
                <>
                  <QuestionsPreview quiz={data} />
                  {data.status === 'published' ? <AttemptsPanel quiz={data} /> : null}
                </>
              )}
            </>
          ) : (
            <EmptyState
              icon={X}
              message={t('quizzes.notFound')}
              actionLabel={t('shell.back')}
              onAction={goBack}
            />
          )}
        </QueryView>
      )}
    </PageBody>
  );
}

function QuizCard({
  quiz,
  section,
  onEdit,
  onDeleted,
}: {
  quiz: QuizDetail;
  section: ContentSection;
  onEdit?: () => void;
  onDeleted: () => void;
}) {
  const { t } = useTranslation();
  const toast = useToast();
  const publish = usePublishQuiz();
  const remove = useDeleteQuiz();
  const publishError = useSaveError(publish.error);
  const [confirming, setConfirming] = useState(false);
  const total = totalOf(quiz);

  return (
    <Card className="w-full max-w-reading gap-3">
      <View className="flex-row flex-wrap items-start justify-between gap-2">
        <View className="min-w-0 flex-1 gap-1">
          <Heading variant="title">{quiz.title}</Heading>
          <Text tone="secondary">
            {quiz.subjectName} · {quiz.batchName}
          </Text>
        </View>
        {/* A student who has submitted sees their state on the result card. */}
        {section === 'student' && quiz.attempted > 0 ? null : (
          <QuizStatus
            section={section}
            row={{
              status: quiz.status,
              closesAt: quiz.closesAt,
              mySubmittedAt: null,
              myMarks: null,
              totalMarks: total,
            }}
          />
        )}
      </View>
      <Text variant="bodyStrong">
        {t('quizzes.closes', { when: dueWhen(quiz.closesAt) })} ·{' '}
        {t('quizzes.questionCount', { count: quiz.questions.length, marks: total })}
      </Text>
      {quiz.instructions ? <Text>{quiz.instructions}</Text> : null}
      <Text variant="small" tone="muted">
        {t('quizzes.setBy', { name: quiz.authorName, date: formatDate(istDate(quiz.createdAt)) })}
      </Text>
      {onEdit ? (
        <View className="gap-3">
          {quiz.status === 'draft' ? (
            <Text variant="small" tone="secondary">
              {t('quizzes.draftNote')}
            </Text>
          ) : null}
          {publishError ? (
            <Text tone="error" accessibilityRole="alert">
              {publishError}
            </Text>
          ) : null}
          {confirming ? <Text>{t('quizzes.publishConfirm', { title: quiz.title })}</Text> : null}
          <View className="flex-row flex-wrap gap-2">
            {quiz.status === 'draft' ? (
              confirming ? (
                <>
                  <Button
                    label={t('quizzes.publishYes')}
                    icon={Send}
                    loading={publish.isPending}
                    onPress={() =>
                      publish.mutate(quiz.id, {
                        onSuccess: () => {
                          setConfirming(false);
                          toast.show(t('quizzes.published'), 'success');
                        },
                      })
                    }
                  />
                  <Button
                    label={t('fees.form.cancel')}
                    variant="ghost"
                    disabled={publish.isPending}
                    onPress={() => setConfirming(false)}
                  />
                </>
              ) : (
                <Button
                  label={t('quizzes.publish')}
                  icon={Send}
                  disabled={quiz.questions.length === 0}
                  onPress={() => setConfirming(true)}
                />
              )
            ) : null}
            {confirming ? null : (
              <Button
                label={t('quizzes.edit')}
                icon={Pencil}
                variant="secondary"
                onPress={onEdit}
              />
            )}
          </View>
          {confirming ? null : (
            <DeleteButton
              label={t('content.delete')}
              question={t('quizzes.deleteConfirm', { title: quiz.title })}
              deleting={remove.isPending}
              onDelete={() =>
                remove.mutate(quiz.id, {
                  onSuccess: () => {
                    toast.show(t('content.deleted'));
                    onDeleted();
                  },
                  onError: (error) => toast.show(t(toAppError(error).messageKey), 'error'),
                })
              }
            />
          )}
        </View>
      ) : null}
    </Card>
  );
}

// ---------------------------------------------------------------------
// Questions and answers (shared)
// ---------------------------------------------------------------------

function OptionLine({
  text,
  index,
  correct,
  chosen,
}: {
  text: string;
  index: number;
  correct: boolean;
  chosen: boolean;
}) {
  const { t } = useTranslation();
  const notes = [chosen ? t('quizzes.chosen') : null, correct ? t('quizzes.right') : null].filter(
    Boolean,
  );
  return (
    <View className="flex-row items-start gap-2">
      <View className="w-5 pt-0.5">
        {correct ? <Icon icon={Check} tone="success" size={16} /> : null}
      </View>
      <Text className="min-w-0 flex-1" variant={chosen ? 'bodyStrong' : 'body'}>
        {`${letter(index)}. ${text}`}
        {notes.length ? ` (${notes.join(', ')})` : ''}
      </Text>
    </View>
  );
}

export function QuestionsPreview({ quiz }: { quiz: QuizDetail }) {
  const { t } = useTranslation();
  if (quiz.questions.length === 0)
    return (
      <View className="w-full max-w-reading">
        <Banner tone="info" message={t('quizzes.noQuestions')} />
      </View>
    );
  return (
    <View className="w-full max-w-reading gap-3">
      <Heading variant="heading">{t('quizzes.questions')}</Heading>
      {quiz.questions.map((q) => (
        <Card key={q.id} className="gap-2">
          <QuestionHead question={q} />
          {q.kind === 'mcq'
            ? q.options.map((text, index) => (
                <OptionLine
                  key={index}
                  text={text}
                  index={index}
                  correct={q.correct === index + 1}
                  chosen={false}
                />
              ))
            : null}
        </Card>
      ))}
    </View>
  );
}

function QuestionHead({
  question,
}: {
  question: Pick<QuizQuestion, 'position' | 'prompt' | 'marks' | 'kind'>;
}) {
  const { t } = useTranslation();
  return (
    <View className="gap-1">
      <Text variant="small" tone="secondary">
        {t(question.kind === 'mcq' ? 'quizzes.mcqNumber' : 'quizzes.writtenNumber', {
          number: question.position,
        })}{' '}
        · {t('quizzes.marksCount', { count: question.marks })}
      </Text>
      <Text variant="bodyStrong">{question.prompt}</Text>
    </View>
  );
}

/** beforeClose: a student's view before the quiz closes (no marks per question yet). */
function AnswerBlock({
  answer,
  beforeClose = false,
}: {
  answer: AttemptAnswer;
  beforeClose?: boolean;
}) {
  const { t } = useTranslation();
  return (
    <View className="gap-2">
      <QuestionHead
        question={{
          position: answer.position,
          prompt: answer.prompt,
          marks: answer.maxMarks,
          kind: answer.kind,
        }}
      />
      {answer.kind === 'mcq' ? (
        <>
          {answer.options.map((text, index) => (
            <OptionLine
              key={index}
              text={text}
              index={index}
              correct={answer.correct === index + 1}
              chosen={answer.choice === index + 1}
            />
          ))}
          {answer.choice === null ? <Text tone="secondary">{t('quizzes.notAnswered')}</Text> : null}
        </>
      ) : (
        <Text tone={answer.text ? 'primary' : 'secondary'}>
          {answer.text ?? t('quizzes.notAnswered')}
        </Text>
      )}
      {beforeClose ? null : (
        <Text variant="small" tone="secondary">
          {answer.marks === null
            ? t('quizzes.waitingMarksShort')
            : t('quizzes.gotMarks', { marks: formatMarks(answer.marks), max: answer.maxMarks })}
        </Text>
      )}
    </View>
  );
}

// ---------------------------------------------------------------------
// Staff: attempts and marking
// ---------------------------------------------------------------------

function AttemptStatus({ row, max }: { row: AttemptRow; max: number }) {
  const { t } = useTranslation();
  if (!row.attemptId)
    return <StatusLabel status="notSubmitted" label={t('quizzes.status.notAttempted')} />;
  if (row.marks !== null)
    return (
      <StatusLabel
        status="approved"
        label={t('quizzes.status.score', { marks: formatMarks(row.marks), max })}
      />
    );
  return (
    <StatusLabel status="pending" label={t('quizzes.status.toMark', { count: row.waiting })} />
  );
}

function AttemptsPanel({ quiz }: { quiz: QuizDetail }) {
  const { t } = useTranslation();
  const attempts = useQuizAttempts(quiz.id, true);
  const [openId, setOpenId] = useState<string | null>(null);
  const rows = attempts.data ?? [];
  const done = rows.filter((row) => row.attemptId);
  const marked = done.filter((row) => row.marks !== null);
  const total = totalOf(quiz);
  const open = rows.find((row) => row.attemptId === openId) ?? null;

  const nextWaiting = (after: string) => {
    const waiting = rows.filter((row) => row.attemptId && row.marks === null);
    const index = waiting.findIndex((row) => row.attemptId === after);
    return waiting[index + 1] ?? waiting.find((row) => row.attemptId !== after) ?? null;
  };

  return (
    <View className="w-full max-w-reading gap-3">
      <Heading variant="heading">{t('quizzes.attempts')}</Heading>
      <QueryView
        pending={attempts.isPending}
        error={attempts.isError}
        onRetry={() => void attempts.refetch()}
      >
        <Text tone="secondary">
          {t('quizzes.counts', {
            attempted: done.length,
            students: rows.length,
            toMark: done.length - marked.length,
          })}
        </Text>
        {open?.attemptId ? (
          <MarkCard
            key={open.attemptId}
            quiz={quiz}
            attemptId={open.attemptId}
            onClose={() => setOpenId(null)}
            onSaved={() => setOpenId(nextWaiting(open.attemptId ?? '')?.attemptId ?? null)}
          />
        ) : null}
        <Card padded={false} className="gap-0">
          {rows.map((row, index) => (
            <ListItem
              key={row.studentId}
              title={row.fullName}
              subtitle={
                row.submittedAt
                  ? `${row.admissionNo} · ${t('quizzes.submittedOn', { when: dueWhen(row.submittedAt) })}`
                  : row.admissionNo
              }
              right={<AttemptStatus row={row} max={total} />}
              onPress={row.attemptId ? () => setOpenId(row.attemptId) : undefined}
              className={index < rows.length - 1 ? 'border-b border-default' : undefined}
            />
          ))}
        </Card>
      </QueryView>
    </View>
  );
}

export function MarkCard({
  quiz,
  attemptId,
  onClose,
  onSaved,
}: {
  quiz: QuizDetail;
  attemptId: string;
  onClose: () => void;
  onSaved: () => void;
}) {
  const { t } = useTranslation();
  const attempt = useQuizAttempt(quiz.id, attemptId);
  return (
    <Card className="gap-4">
      <View className="flex-row items-start justify-between gap-2">
        <Text variant="bodyStrong" className="min-w-0 flex-1">
          {attempt.data?.fullName ?? ''}
        </Text>
        <Button label={t('assignments.close')} icon={X} variant="ghost" onPress={onClose} />
      </View>
      <QueryView
        pending={attempt.isPending}
        error={attempt.isError}
        onRetry={() => void attempt.refetch()}
      >
        {attempt.data ? <MarkForm quiz={quiz} attempt={attempt.data} onSaved={onSaved} /> : null}
      </QueryView>
    </Card>
  );
}

function MarkForm({
  quiz,
  attempt,
  onSaved,
}: {
  quiz: QuizDetail;
  attempt: AttemptView;
  onSaved: () => void;
}) {
  const { t } = useTranslation();
  const toast = useToast();
  const grade = useGradeAttempt();
  const saveError = useSaveError(grade.error);
  const toMark = attempt.answers.filter((a) => a.kind === 'written' && a.text);
  const [marks, setMarks] = useState<Record<string, string>>(() =>
    Object.fromEntries(
      toMark.map((a) => [a.questionId, a.marks === null ? '' : formatMarks(a.marks)]),
    ),
  );
  const [reply, setReply] = useState(attempt.reply ?? '');
  const [tried, setTried] = useState(false);
  const allOk = toMark.every((a) => writtenMarksOk(marks[a.questionId] ?? '', a.maxMarks));

  const save = () => {
    setTried(true);
    if (!allOk || reply.trim().length > 1000) return;
    grade.mutate(
      {
        attemptId: attempt.attemptId,
        marks: toMark.map((a) => ({
          questionId: a.questionId,
          marks: Number(marks[a.questionId]),
        })),
        reply: reply.trim(),
      },
      {
        onSuccess: () => {
          toast.show(t('quizzes.marksSaved', { name: attempt.fullName }), 'success');
          onSaved();
        },
      },
    );
  };

  return (
    <View className="gap-4">
      <Text variant="small" tone="secondary">
        {t('quizzes.submittedOn', { when: dueWhen(attempt.submittedAt) })}
      </Text>
      {attempt.answers.map((answer) => (
        <View key={answer.questionId} className="gap-2 border-b border-default pb-3">
          <AnswerBlock answer={answer} />
          {quiz.canGrade && answer.kind === 'written' && answer.text ? (
            <View className="tablet:w-64">
              <TextField
                label={t('quizzes.marksFor', { number: answer.position, max: answer.maxMarks })}
                value={marks[answer.questionId] ?? ''}
                onChangeText={(text) => setMarks((m) => ({ ...m, [answer.questionId]: text }))}
                keyboardType="decimal-pad"
                maxLength={5}
                error={
                  tried && !writtenMarksOk(marks[answer.questionId] ?? '', answer.maxMarks)
                    ? t('quizzes.errors.writtenMarks', { max: answer.maxMarks })
                    : undefined
                }
              />
            </View>
          ) : null}
        </View>
      ))}
      {quiz.canGrade ? (
        <>
          <TextField
            label={t('assignments.reply')}
            value={reply}
            onChangeText={setReply}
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
              label={t('quizzes.saveMarks')}
              icon={ChevronRight}
              loading={grade.isPending}
              onPress={save}
            />
          </View>
          <Text variant="small" tone="muted">
            {t('quizzes.markHint')}
          </Text>
        </>
      ) : null}
    </View>
  );
}

// ---------------------------------------------------------------------
// Student: attempt and result
// ---------------------------------------------------------------------

function StudentPanel({ quiz }: { quiz: QuizDetail }) {
  const { t } = useTranslation();
  const mine = useQuizAttempt(quiz.id, null, quiz.attempted > 0);
  if (quiz.attempted > 0)
    return (
      <QueryView pending={mine.isPending} error={mine.isError} onRetry={() => void mine.refetch()}>
        {mine.data ? <Result quiz={quiz} attempt={mine.data} /> : null}
      </QueryView>
    );
  if (quiz.closed)
    return (
      <View className="w-full max-w-reading gap-3">
        <Banner tone="info" message={t('quizzes.closedMissed')} />
        <QuestionsPreview quiz={quiz} />
      </View>
    );
  return <AttemptForm quiz={quiz} />;
}

function Result({ quiz, attempt }: { quiz: QuizDetail; attempt: AttemptView }) {
  const { t } = useTranslation();
  const total = totalOf(quiz);
  return (
    <View className="w-full max-w-reading gap-3">
      <Card className="gap-2">
        <Text variant="heading">
          {attempt.marks !== null
            ? t('quizzes.yourScore', { marks: formatMarks(attempt.marks), max: total })
            : t('quizzes.status.waitingMarks')}
        </Text>
        <Text tone="secondary">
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
          <AnswerBlock answer={answer} beforeClose={!quiz.closed} />
        </Card>
      ))}
    </View>
  );
}

function AttemptForm({ quiz }: { quiz: QuizDetail }) {
  const { t } = useTranslation();
  const toast = useToast();
  const submit = useSubmitQuiz();
  const saveError = useSaveError(submit.error);
  const [choices, setChoices] = useState<Record<string, number>>({});
  const [texts, setTexts] = useState<Record<string, string>>({});
  const [confirming, setConfirming] = useState(false);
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
      {
        onSuccess: () => {
          setConfirming(false);
          toast.show(t('quizzes.submitted'), 'success');
        },
      },
    );

  return (
    <View className="w-full max-w-reading gap-3">
      <Banner tone="info" message={t('quizzes.onceOnly')} />
      {quiz.questions.map((q) => (
        <Card key={q.id} className="gap-3">
          <QuestionHead question={q} />
          {q.kind === 'mcq' ? (
            <RadioGroup
              label={t('quizzes.yourAnswer', { number: q.position })}
              value={choices[q.id] === undefined ? undefined : String(choices[q.id])}
              onChange={(value) => setChoices((c) => ({ ...c, [q.id]: Number(value) }))}
              options={q.options.map((text, index) => ({
                value: String(index + 1),
                label: `${letter(index)}. ${text}`,
              }))}
            />
          ) : (
            <TextField
              label={t('quizzes.yourAnswer', { number: q.position })}
              value={texts[q.id] ?? ''}
              onChangeText={(text) => setTexts((m) => ({ ...m, [q.id]: text }))}
              multiline
              maxLength={2000}
            />
          )}
        </Card>
      ))}
      {saveError ? (
        <Text tone="error" accessibilityRole="alert">
          {saveError}
        </Text>
      ) : null}
      {confirming ? (
        <Card className="gap-3">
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
      ) : (
        <View className="flex-row">
          <Button label={t('quizzes.submit')} icon={Send} onPress={() => setConfirming(true)} />
        </View>
      )}
    </View>
  );
}
