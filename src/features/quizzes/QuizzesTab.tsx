import { router } from 'expo-router';
import { ListChecks, Plus } from 'lucide-react-native';
import { useState } from 'react';
import { useTranslation } from 'react-i18next';
import { View } from 'react-native';

import { QueryView } from '@/components/editor';
import { FilterButton } from '@/components/filterButton';
import { ListSearch } from '@/components/listSearch';
import { Button, Card, EmptyState, ListItem, StatusLabel } from '@/components/ui';
import { dueWhen } from '@/features/assignments/AssignmentsTab';
import { formatMarks } from '@/features/assignments/schema';
import { CONTENT_FOLDER, type ContentSection } from '@/features/content/ContentHomeScreen';
import { matchesText } from '@/lib/search';
import type { QuizRow } from '@/services/quizzesApi';

import { useQuizzes } from './queries';
import { QuizEditor } from './QuizEditor';

export { QuizEditor };

interface Target {
  branchId: string;
  batchId: string;
  subjectId: string;
}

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
