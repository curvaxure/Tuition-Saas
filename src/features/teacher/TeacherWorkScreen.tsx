// The teacher's assignments or quizzes across every class they teach
// (canvas T-Assignments, W-T-Assignments, T-Quizzes, W-T-Quizzes): a
// count, search, one row per item (opens its page: answers and grading,
// or scores and marking), and Add, which asks for the class and opens the
// form in place.
import { router } from 'expo-router';
import { ClipboardList, ListChecks, Plus, SearchX, X } from 'lucide-react-native';
import { memo, useState } from 'react';
import { useTranslation } from 'react-i18next';
import { Pressable, View } from 'react-native';

import { ChoiceChips, QueryView } from '@/components/editor';
import {
  Button,
  Card,
  EmptyState,
  Icon,
  IconButton,
  IconTile,
  ListItem,
  SearchField,
  Text,
} from '@/components/ui';
import { AssignmentEditor, dueWhen } from '@/features/assignments/AssignmentsTab';
import { QuizEditor, QuizStatus } from '@/features/quizzes/QuizzesTab';
import { cn } from '@/lib/cn';
import { useFeature } from '@/lib/useFeature';
import { matchesText } from '@/lib/search';

import { Fab, PanelCard, TeacherPage, TwoColumns, useWide } from './parts';
import {
  useTeacherAssignments,
  useTeacherQuizzes,
  type ClassOf,
  type TeacherAssignment,
  type TeacherQuiz,
} from './queries';

type Kind = 'assignments' | 'quizzes';

interface Row {
  id: string;
  title: string;
  where: ClassOf;
  when: string;
  quiz?: TeacherQuiz;
}

const classKey = (row: Pick<ClassOf, 'batchId' | 'subjectId'>) => `${row.batchId}:${row.subjectId}`;

export function TeacherAssignmentsScreen() {
  const list = useTeacherAssignments();
  const rows: Row[] = list.rows.map((row: TeacherAssignment) => ({
    id: row.id,
    title: row.title,
    where: row,
    when: row.dueAt,
  }));
  return <WorkList kind="assignments" list={list} rows={rows} />;
}

export function TeacherQuizzesScreen() {
  const { t } = useTranslation();
  const enabled = useFeature('quizzes');
  const list = useTeacherQuizzes(enabled);
  const rows: Row[] = list.rows.map((row: TeacherQuiz) => ({
    id: row.id,
    title: row.title,
    where: row,
    when: row.closesAt,
    quiz: row,
  }));
  if (!enabled) {
    return (
      <TeacherPage>
        <EmptyState icon={X} message={t('errors.featureOff')} />
      </TeacherPage>
    );
  }
  return <WorkList kind="quizzes" list={list} rows={rows} />;
}

function WorkList({
  kind,
  list,
  rows,
}: {
  kind: Kind;
  list: {
    classes: ClassOf[];
    isPending: boolean;
    isError: boolean;
    refetch: () => void;
  };
  rows: Row[];
}) {
  const { t } = useTranslation();
  const wide = useWide();
  const [query, setQuery] = useState('');
  const [adding, setAdding] = useState(false);
  const [picked, setPicked] = useState('');
  const shown = rows.filter((row) =>
    matchesText(query, [row.title, row.where.batchName, row.where.subjectName]),
  );
  const postable = list.classes.filter((row) => row.canPost);
  const target =
    postable.find((row) => classKey(row) === picked) ??
    (postable.length === 1 ? postable[0] : undefined);
  const open = (id: string) =>
    router.push({
      pathname:
        kind === 'assignments' ? '/teacher/classes/assignment/[id]' : '/teacher/classes/quiz/[id]',
      params: { id },
    });
  const closeAdd = () => {
    setAdding(false);
    setPicked('');
  };

  const count = (
    <Text variant="small" tone="muted" className="font-medium">
      {t(`teacherWork.${kind}.count`, { count: rows.length })}
    </Text>
  );
  const search = (
    <SearchField
      label={t(`teacherWork.${kind}.search`)}
      value={query}
      onChangeText={setQuery}
      clearLabel={t('common.clearSearch')}
    />
  );
  const body = (
    <QueryView pending={list.isPending} error={list.isError} onRetry={list.refetch}>
      {shown.length === 0 ? (
        <Card className="items-center gap-2.5 px-4 py-7">
          <IconTile
            icon={rows.length ? SearchX : kind === 'assignments' ? ClipboardList : ListChecks}
          />
          <Text variant="bodyStrong" className="text-center font-bold">
            {rows.length ? t('teacherWork.noMatch') : t(`teacherWork.${kind}.none`)}
          </Text>
          <Text variant="small" tone="muted" className="text-center">
            {t(`teacherWork.${kind}.noneHint`)}
          </Text>
        </Card>
      ) : (
        <Card padded={false}>
          {shown.map((row, index) => (
            <WorkRow
              key={row.id}
              kind={kind}
              row={row}
              wide={wide}
              divider={index > 0}
              onPress={() => open(row.id)}
            />
          ))}
        </Card>
      )}
    </QueryView>
  );
  const addPanel = adding ? (
    <View className="gap-3">
      {target ? null : (
        <PanelCard
          title={t(`teacherWork.${kind}.add`)}
          right={<IconButton icon={X} accessibilityLabel={t('setup.cancel')} onPress={closeAdd} />}
        >
          <View className="gap-2 px-4 pb-4">
            <Text variant="label" tone="secondary">
              {t('teacherWork.forClass')}
            </Text>
            <ChoiceChips
              label={t('teacherWork.forClass')}
              options={postable.map((row) => ({
                value: classKey(row),
                label: `${row.batchName} · ${row.subjectName}`,
              }))}
              value={picked}
              onChange={setPicked}
            />
            {postable.length === 0 ? (
              <Text variant="small" tone="muted">
                {t('teacherWork.noClasses')}
              </Text>
            ) : null}
          </View>
        </PanelCard>
      )}
      {target ? (
        kind === 'assignments' ? (
          <AssignmentEditor
            target={{
              branchId: target.branchId,
              batchId: target.batchId,
              subjectId: target.subjectId,
            }}
            row={null}
            onDone={closeAdd}
            batchName={target.batchName}
            subjectName={target.subjectName}
          />
        ) : (
          <QuizEditor
            target={{
              branchId: target.branchId,
              batchId: target.batchId,
              subjectId: target.subjectId,
            }}
            quiz={null}
            batchName={target.batchName}
            subjectName={target.subjectName}
            onDone={(id) => {
              closeAdd();
              if (id) open(id);
            }}
          />
        )
      ) : null}
    </View>
  ) : null;

  if (wide) {
    return (
      <TeacherPage>
        <View className="flex-row items-center gap-3">
          <View className="min-w-0 flex-1">{count}</View>
          <View className="w-search">{search}</View>
          {adding ? null : (
            <Button
              label={t(`teacherWork.${kind}.add`)}
              icon={Plus}
              onPress={() => setAdding(true)}
            />
          )}
        </View>
        <TwoColumns
          main={body}
          side={
            addPanel ?? (
              <Card className="items-center gap-2.5 px-2 py-6">
                <IconTile icon={kind === 'assignments' ? ClipboardList : ListChecks} tone="b" />
                <Text variant="bodyStrong" className="text-center font-bold">
                  {t(`teacherWork.${kind}.pick`)}
                </Text>
                <Text variant="small" tone="muted" className="text-center">
                  {t(`teacherWork.${kind}.pickHint`)}
                </Text>
              </Card>
            )
          }
        />
      </TeacherPage>
    );
  }
  return (
    <View className="flex-1">
      <TeacherPage>
        {count}
        {addPanel}
        {adding ? null : (
          <>
            {search}
            {body}
            <View className="h-16" />
          </>
        )}
      </TeacherPage>
      {adding ? null : (
        <Fab label={t(`teacherWork.${kind}.add`)} icon={Plus} onPress={() => setAdding(true)} />
      )}
    </View>
  );
}

/** Phone: canvas .row (ico, title, class · due, chevron). Web: title, subject, batch, due. */
const WorkRow = memo(function WorkRow({
  kind,
  row,
  wide,
  divider,
  onPress,
}: {
  kind: Kind;
  row: Row;
  wide: boolean;
  divider: boolean;
  onPress: () => void;
}) {
  const { t } = useTranslation();
  const icon = kind === 'assignments' ? ClipboardList : ListChecks;
  const when =
    kind === 'assignments'
      ? t('assignments.due', { when: dueWhen(row.when) })
      : t('quizzes.closes', { when: dueWhen(row.when) });
  const status = row.quiz ? <QuizStatus row={row.quiz} section="teacher" /> : undefined;
  if (!wide) {
    return (
      <ListItem
        divider={divider}
        icon={icon}
        iconTone={kind === 'assignments' ? 'b' : 'p'}
        title={row.title}
        subtitle={`${row.where.batchName} ${row.where.subjectName} · ${when}`}
        right={status}
        onPress={onPress}
      />
    );
  }
  return (
    <Pressable
      accessibilityRole="button"
      accessibilityLabel={row.title}
      onPress={onPress}
      className={cn(
        'min-h-13 flex-row items-center gap-3.5 px-3.5 py-3 hover:bg-subtle active:bg-subtle',
        divider && 'border-t border-default',
      )}
    >
      <Text variant="bodyStrong" className="min-w-0 flex-1" numberOfLines={1}>
        {row.title}
      </Text>
      <Text tone="secondary" className="w-28" numberOfLines={1}>
        {row.where.subjectName}
      </Text>
      <Text tone="secondary" className="w-28" numberOfLines={1}>
        {row.where.batchName}
      </Text>
      <Text tone="secondary" numeric className="w-36" numberOfLines={1}>
        {dueWhen(row.when)}
      </Text>
      {status ?? <Icon icon={icon} size={18} tone="muted" />}
    </Pressable>
  );
});
