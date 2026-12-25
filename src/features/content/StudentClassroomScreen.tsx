import { router } from 'expo-router';
import { BookOpen, ChevronRight, FileCheck2 } from 'lucide-react-native';
import { createElement, memo, useState } from 'react';
import { useTranslation } from 'react-i18next';
import { Pressable, View } from 'react-native';

import { QueryView } from '@/components/editor';
import { subjectIcon } from '@/components/SubjectArt';
import { Card, EmptyState, Icon, IconTile, ListItem, SearchField, Text } from '@/components/ui';
import { useDueWork } from '@/features/assignments/queries';
import { useExamResults } from '@/features/exams/queries';
import { StudentBody, SubjectTile } from '@/features/student/parts';
import { useLectures } from '@/features/timetable/queries';
import { cn } from '@/lib/cn';
import { addDays, mondayOf, todayIst } from '@/lib/dates';
import { matchesText } from '@/lib/search';
import { useBreakpoint } from '@/lib/useBreakpoint';
import type { ContentSubject } from '@/services/contentApi';
import { SUBJECT_INK, subjectColour } from '@/theme/subjects';

import { useContentSubjects } from './queries';
import { StudentSubjectContent } from './StudentSubjectContent';

/** Who teaches each subject, from this fortnight's lectures (subject id → name). */
export function useSubjectTeachers(): Map<string, string> {
  const monday = mondayOf(todayIst());
  const lectures = useLectures(monday, addDays(monday, 13), {});
  const teachers = new Map<string, string>();
  for (const lecture of lectures.data ?? []) {
    if (!teachers.has(lecture.subjectId)) teachers.set(lecture.subjectId, lecture.teacherName);
  }
  return teachers;
}

const openSubject = (subject: ContentSubject) =>
  router.push({
    pathname: '/student/classroom/[batchId]/[subjectId]',
    params: { batchId: subject.batchId, subjectId: subject.subjectId },
  } as never);

/**
 * A student's Classroom (canvas S-Classroom, W-S-Classroom). Phones: a
 * search box, the subjects as coloured cards (with work due), and Exams
 * and results. Wide screens: the subject list beside the picked subject.
 */
export function StudentClassroomScreen() {
  const { t } = useTranslation();
  const wide = useBreakpoint() !== 'phone';
  const subjects = useContentSubjects(null, null);
  const teachers = useSubjectTeachers();
  const due = useDueWork();
  const exams = useExamResults(null, undefined, !wide);
  const [query, setQuery] = useState('');
  const [picked, setPicked] = useState<string | null>(null);
  const rows = subjects.data ?? [];
  const dueBySubject = new Map<string, number>();
  for (const row of due.data ?? []) {
    dueBySubject.set(row.subjectName, (dueBySubject.get(row.subjectName) ?? 0) + 1);
  }
  const shown = rows.filter((row) =>
    matchesText(query, [row.subjectName, teachers.get(row.subjectId)]),
  );
  const latestExam = (exams.data ?? []).slice(-1)[0];
  const keyOf = (row: ContentSubject) => `${row.batchId}:${row.subjectId}`;
  const selected = rows.find((row) => keyOf(row) === picked) ?? rows[0];

  return (
    <StudentBody>
      <QueryView
        pending={subjects.isPending}
        error={subjects.isError}
        onRetry={() => void subjects.refetch()}
      >
        {rows.length === 0 ? (
          <EmptyState icon={BookOpen} message={t('content.home.studentNone')} />
        ) : wide && selected ? (
          <View className="flex-row items-start gap-4.5">
            <Card padded={false} className="w-console-list">
              {rows.map((row, index) => {
                const on = keyOf(row) === keyOf(selected);
                return (
                  <ListItem
                    key={keyOf(row)}
                    left={<SubjectTile name={row.subjectName} size={36} />}
                    title={row.subjectName}
                    subtitle={teachers.get(row.subjectId) ?? row.batchName}
                    divider={index > 0}
                    right={<View />}
                    accessibilityLabel={row.subjectName}
                    onPress={() => setPicked(keyOf(row))}
                    className={on ? 'bg-accent-soft' : undefined}
                  />
                );
              })}
            </Card>
            <View className="min-w-0 flex-1">
              <StudentSubjectContent
                key={keyOf(selected)}
                subject={selected}
                teacher={teachers.get(selected.subjectId)}
                wide
              />
            </View>
          </View>
        ) : (
          <>
            {rows.length > 4 ? (
              <SearchField
                label={t('content.student.search')}
                value={query}
                onChangeText={setQuery}
                clearLabel={t('common.clearSearch')}
              />
            ) : null}
            {pairs(shown).map((pair) => (
              <View key={pair.map(keyOf).join('|')} className="flex-row gap-3">
                {pair.map((row) => (
                  <SubjectCard
                    key={keyOf(row)}
                    subject={row}
                    teacher={teachers.get(row.subjectId)}
                    due={dueBySubject.get(row.subjectName) ?? 0}
                  />
                ))}
                {pair.length === 1 ? <View className="flex-1" /> : null}
              </View>
            ))}
            <Card
              onPress={() => router.push('/student/me/exams')}
              accessibilityLabel={t('myExams.title')}
              className="flex-row items-center gap-3"
            >
              <IconTile icon={FileCheck2} tone="p" />
              <View className="min-w-0 flex-1">
                <Text className="font-bold">{t('myExams.title')}</Text>
                <Text variant="small" tone="muted" numberOfLines={1}>
                  {latestExam
                    ? t('content.student.resultsOut', { name: latestExam.name })
                    : t('content.student.resultsHint')}
                </Text>
              </View>
              <Icon icon={ChevronRight} size={20} tone="muted" />
            </Card>
          </>
        )}
      </QueryView>
    </StudentBody>
  );
}

function pairs<T>(rows: T[]): T[][] {
  const out: T[][] = [];
  for (let index = 0; index < rows.length; index += 2) out.push(rows.slice(index, index + 2));
  return out;
}

/**
 * Canvas S-Classroom card: a 92 px band in the subject's colour with its
 * picture large and faint, a white "1 due" pill, then the name and teacher.
 */
const SubjectCard = memo(function SubjectCard({
  subject,
  teacher,
  due,
}: {
  subject: ContentSubject;
  teacher?: string;
  due: number;
}) {
  const { t } = useTranslation();
  const label = [
    subject.subjectName,
    teacher,
    due ? t('content.student.dueBadge', { count: due }) : null,
  ]
    .filter(Boolean)
    .join(', ');
  return (
    <Pressable
      accessibilityRole="button"
      accessibilityLabel={label}
      onPress={() => openSubject(subject)}
      className="min-w-0 flex-1 overflow-hidden rounded-card border border-default bg-surface hover:bg-subtle active:bg-subtle"
    >
      <View
        className="h-24 overflow-hidden"
        style={{ backgroundColor: subjectColour(subject.subjectName) }}
      >
        <View
          aria-hidden
          pointerEvents="none"
          className="absolute -bottom-3.5 -right-1.5 opacity-30"
        >
          {createElement(subjectIcon(subject.subjectName), {
            size: 72,
            color: SUBJECT_INK,
            strokeWidth: 2,
          })}
        </View>
        {due > 0 ? (
          <View className="absolute right-2.5 top-2.5 rounded-lg bg-surface px-2 py-0.5">
            <Text variant="caption" className="font-bold">
              {t('content.student.dueBadge', { count: due })}
            </Text>
          </View>
        ) : null}
      </View>
      <View className={cn('p-3')}>
        <Text className="font-bold" numberOfLines={1}>
          {subject.subjectName}
        </Text>
        <Text variant="small" tone="muted" numberOfLines={1}>
          {teacher ?? subject.batchName}
        </Text>
      </View>
    </Pressable>
  );
});
