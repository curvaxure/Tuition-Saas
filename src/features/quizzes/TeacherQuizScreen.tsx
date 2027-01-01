import { router, useLocalSearchParams } from 'expo-router';
import { ChevronRight, PenLine, Pencil, Send, X } from 'lucide-react-native';
import { memo, useState } from 'react';
import { useTranslation } from 'react-i18next';
import { Pressable, View } from 'react-native';

import { QueryView } from '@/components/editor';
import { useSaveError } from '@/components/formFields';
import {
  Avatar,
  Button,
  Card,
  EmptyState,
  Icon,
  ListItem,
  StatusLabel,
  Text,
  useToast,
} from '@/components/ui';
import { dueWhen } from '@/features/assignments/AssignmentsTab';
import { formatMarks } from '@/features/assignments/schema';
import {
  usePageHead,
  CountTile,
  DeleteRow,
  PanelCard,
  TeacherPage,
  TwoColumns,
  useWide,
} from '@/features/teacher/parts';
import { cn } from '@/lib/cn';
import { toAppError, isGone } from '@/lib/errors';
import { useFeature } from '@/lib/useFeature';
import type { AttemptRow, QuizDetail } from '@/services/quizzesApi';

import { useDeleteQuiz, usePublishQuiz, useQuiz, useQuizAttempts } from './queries';
import { MarkCard, QuestionsPreview } from './QuizScreen';
import { QuizEditor } from './QuizzesTab';

const totalOf = (quiz: QuizDetail) => quiz.questions.reduce((sum, q) => sum + q.marks, 0);

/**
 * One of the teacher's quizzes (canvas T-QuizResults, W-T-QuizResults):
 * counts, the written answers to mark, the class's scores and the quiz's
 * actions (Change in place, Publish for a draft, Delete). Marking one
 * student opens in place, with Save marks and next.
 */
export function TeacherQuizScreen() {
  const { t } = useTranslation();
  const enabled = useFeature('quizzes');
  const wide = useWide();
  const { id = '' } = useLocalSearchParams<{ id: string }>();
  const quiz = useQuiz(enabled ? id : '');
  const [editing, setEditing] = useState(false);
  const data = quiz.data;
  const goBack = () => {
    if (router.canGoBack()) router.back();
    else if (data)
      router.replace({
        pathname: '/teacher/classes/[batchId]/[subjectId]',
        params: { batchId: data.batchId, subjectId: data.subjectId },
      });
    else router.replace('/teacher/classes');
  };

  usePageHead({
    title: data?.title ?? t('quizzes.teacher.title'),
    sub: data
      ? t('quizzes.teacher.sub', { batch: data.batchName, when: dueWhen(data.closesAt) })
      : undefined,
  });
  return (
    <TeacherPage>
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
            editing ? (
              <View className="w-full">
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
            ) : data.status === 'draft' ? (
              <Draft
                quiz={data}
                wide={wide}
                onEdit={data.canEdit ? () => setEditing(true) : undefined}
                onDeleted={goBack}
              />
            ) : (
              <Results
                quiz={data}
                wide={wide}
                onEdit={data.canEdit ? () => setEditing(true) : undefined}
                onDeleted={goBack}
              />
            )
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
    </TeacherPage>
  );
}

/** A draft: its questions, Publish (asks first) and the actions. */
function Draft({
  quiz,
  wide,
  onEdit,
  onDeleted,
}: {
  quiz: QuizDetail;
  wide: boolean;
  onEdit?: () => void;
  onDeleted: () => void;
}) {
  const { t } = useTranslation();
  const toast = useToast();
  const publish = usePublishQuiz();
  const publishError = useSaveError(publish.error);
  const [confirming, setConfirming] = useState(false);
  const total = totalOf(quiz);

  const publishCard = onEdit ? (
    <Card tone="accentSoft" className="gap-3">
      <Text variant="bodyStrong">{t('quizzes.draftNote')}</Text>
      <Text variant="small" tone="secondary">
        {t('quizzes.questionCount', { count: quiz.questions.length, marks: total })}
      </Text>
      {confirming ? <Text>{t('quizzes.publishConfirm', { title: quiz.title })}</Text> : null}
      {publishError ? (
        <Text tone="error" accessibilityRole="alert">
          {publishError}
        </Text>
      ) : null}
      <View className="flex-row gap-2.5">
        {confirming ? (
          <Button
            label={t('setup.cancel')}
            variant="outline"
            disabled={publish.isPending}
            onPress={() => setConfirming(false)}
          />
        ) : null}
        <Button
          label={
            confirming
              ? t('quizzes.publishYes')
              : t('quizzes.teacher.publishTo', { batch: quiz.batchName })
          }
          icon={Send}
          className="flex-1"
          loading={publish.isPending}
          disabled={quiz.questions.length === 0}
          onPress={() =>
            confirming
              ? publish.mutate(quiz.id, {
                  onSuccess: () => {
                    setConfirming(false);
                    toast.show(t('quizzes.published'), 'success');
                  },
                })
              : setConfirming(true)
          }
        />
      </View>
    </Card>
  ) : null;
  const actions = <Actions quiz={quiz} wide={wide} onEdit={onEdit} onDeleted={onDeleted} />;

  return wide ? (
    <TwoColumns
      main={<QuestionsPreview quiz={quiz} />}
      side={
        <>
          {publishCard}
          {actions}
        </>
      }
    />
  ) : (
    <>
      {publishCard}
      <QuestionsPreview quiz={quiz} />
      {actions}
    </>
  );
}

/** A published quiz: counts, written answers to mark, scores, actions. */
function Results({
  quiz,
  wide,
  onEdit,
  onDeleted,
}: {
  quiz: QuizDetail;
  wide: boolean;
  onEdit?: () => void;
  onDeleted: () => void;
}) {
  const { t } = useTranslation();
  const attempts = useQuizAttempts(quiz.id, true);
  const [openId, setOpenId] = useState<string | null>(null);
  const rows = attempts.data ?? [];
  const total = totalOf(quiz);
  const took = rows.filter((row) => row.attemptId);
  const marked = took.filter((row) => row.marks !== null);
  const waiting = took.filter((row) => row.marks === null);
  const answersToMark = waiting.reduce((sum, row) => sum + row.waiting, 0);
  const notTaken = rows.length - took.length;
  const average =
    marked.length > 0
      ? formatMarks(
          Math.round(
            (marked.reduce((sum, row) => sum + (row.marks ?? 0), 0) / marked.length) * 10,
          ) / 10,
        )
      : '–';
  const open = rows.find((row) => row.attemptId === openId) ?? null;

  const nextWaiting = (after: string) => {
    const index = waiting.findIndex((row) => row.attemptId === after);
    return waiting[index + 1] ?? waiting.find((row) => row.attemptId !== after) ?? null;
  };

  const stats = (
    <View className="flex-row gap-3 tablet:gap-3.5">
      <CountTile
        tone={wide ? 'info' : 'default'}
        value={String(took.length)}
        label={t('quizzes.teacher.tookIt')}
      />
      <CountTile
        tone={wide ? 'success' : 'default'}
        value={average}
        label={wide ? t('quizzes.teacher.averageOf', { max: total }) : t('quizzes.teacher.average')}
      />
      <CountTile
        tone={wide ? 'accentSoft' : 'default'}
        value={String(answersToMark)}
        label={wide ? t('quizzes.teacher.writtenToMark') : t('quizzes.teacher.toMark')}
      />
      {wide ? (
        <CountTile tone="subtle" value={String(notTaken)} label={t('quizzes.teacher.notTaken')} />
      ) : null}
    </View>
  );

  const toMarkCard =
    answersToMark > 0 && quiz.canGrade ? (
      <Pressable
        accessibilityRole="button"
        accessibilityLabel={t('quizzes.teacher.answersToMark', { count: answersToMark })}
        onPress={() => setOpenId(waiting[0]?.attemptId ?? null)}
        className="flex-row items-center gap-3 rounded-card border border-accent-soft bg-accent-soft p-4 hover:opacity-90 active:opacity-90"
      >
        <Icon icon={PenLine} size={22} tone="accent" />
        <View className="min-w-0 flex-1">
          <Text variant="bodyStrong" className="font-bold">
            {t('quizzes.teacher.answersToMark', { count: answersToMark })}
          </Text>
          <Text variant="caption" tone="muted">
            {t('quizzes.teacher.fromStudents', { count: waiting.length })}
          </Text>
        </View>
        <Icon icon={ChevronRight} size={20} tone="muted" />
      </Pressable>
    ) : null;

  const marking = open?.attemptId ? (
    <MarkCard
      key={open.attemptId}
      quiz={quiz}
      attemptId={open.attemptId}
      onClose={() => setOpenId(null)}
      onSaved={() => setOpenId(nextWaiting(open.attemptId ?? '')?.attemptId ?? null)}
    />
  ) : null;

  const scores = (
    <PanelCard title={t('quizzes.teacher.scores')}>
      {rows.length === 0 ? (
        <Text variant="small" tone="muted" className="px-4 pb-4">
          {t('quizzes.teacher.noStudents')}
        </Text>
      ) : (
        rows.map((row) => (
          <ScoreRow
            key={row.studentId}
            row={row}
            max={total}
            selected={row.attemptId !== null && row.attemptId === openId}
            onPress={row.attemptId ? () => setOpenId(row.attemptId) : undefined}
          />
        ))
      )}
    </PanelCard>
  );
  const actions = <Actions quiz={quiz} wide={wide} onEdit={onEdit} onDeleted={onDeleted} />;

  return (
    <QueryView
      pending={attempts.isPending}
      error={attempts.isError}
      onRetry={() => void attempts.refetch()}
    >
      {wide ? (
        <>
          {stats}
          <TwoColumns
            main={
              <>
                {marking}
                {scores}
              </>
            }
            side={
              <>
                {toMarkCard}
                {actions}
              </>
            }
          />
        </>
      ) : marking ? (
        marking
      ) : (
        <>
          {stats}
          {toMarkCard}
          {scores}
          {actions}
        </>
      )}
    </QueryView>
  );
}

/** Canvas score row: avatar, name, the score (or "6 + ? / 10", or Not taken). */
const ScoreRow = memo(function ScoreRow({
  row,
  max,
  selected,
  onPress,
}: {
  row: AttemptRow;
  max: number;
  selected: boolean;
  onPress?: () => void;
}) {
  const { t } = useTranslation();
  const status = !row.attemptId ? (
    <StatusLabel status="cancelled" label={t('quizzes.status.notAttempted')} />
  ) : row.marks !== null ? (
    <StatusLabel
      status="approved"
      label={t('quizzes.status.score', { marks: formatMarks(row.marks), max })}
    />
  ) : (
    <StatusLabel
      status="late"
      label={t('quizzes.teacher.partScore', { marks: formatMarks(row.marksSoFar ?? 0), max })}
    />
  );
  return (
    <Pressable
      accessibilityRole={onPress ? 'button' : undefined}
      accessibilityLabel={row.fullName}
      aria-selected={selected}
      disabled={!onPress}
      onPress={onPress}
      className={cn(
        'min-h-14 flex-row items-center gap-3 border-t border-default px-4 py-3',
        selected ? 'bg-accent-soft' : onPress && 'hover:bg-subtle active:bg-subtle',
      )}
    >
      <Avatar name={row.fullName} size="sm" tone="soft" />
      <View className="min-w-0 flex-1">
        <Text variant="bodyStrong" numberOfLines={1}>
          {row.fullName}
        </Text>
        <Text variant="small" tone="muted" numberOfLines={1}>
          {row.submittedAt
            ? t('quizzes.submittedOn', { when: dueWhen(row.submittedAt) })
            : row.admissionNo}
        </Text>
      </View>
      {status}
    </Pressable>
  );
});

/** Canvas Actions card (phone: rows in a card; web: "Quiz" with rows). */
function Actions({
  quiz,
  wide,
  onEdit,
  onDeleted,
}: {
  quiz: QuizDetail;
  wide: boolean;
  onEdit?: () => void;
  onDeleted: () => void;
}) {
  const { t } = useTranslation();
  const toast = useToast();
  const remove = useDeleteQuiz();
  if (!onEdit) return null;
  return (
    <PanelCard title={wide ? t('quizzes.teacher.quiz') : undefined}>
      <ListItem
        icon={Pencil}
        iconTone={wide ? 'r' : 'n'}
        title={t('quizzes.teacher.editTitle')}
        subtitle={t('quizzes.teacher.editSub')}
        onPress={onEdit}
      />
      <DeleteRow
        title={t('quizzes.teacher.deleteTitle')}
        sub={t('quizzes.teacher.deleteSub')}
        question={t('quizzes.deleteConfirm', { title: quiz.title })}
        keepLabel={t('assignments.teacher.keep')}
        deleteLabel={t('content.deleteYes')}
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
    </PanelCard>
  );
}
