import { router } from 'expo-router';
import { ChevronRight, MessageCircleQuestion, MessageSquarePlus } from 'lucide-react-native';
import { Fragment, useState, type ReactNode } from 'react';
import { useTranslation } from 'react-i18next';
import { ScrollView, View } from 'react-native';

import { QueryView } from '@/components/editor';
import { Button, Card, Chip, Icon, IconTile, Text } from '@/components/ui';
import { useAssignments } from '@/features/assignments/queries';
import { useDoubts } from '@/features/doubts/queries';
import { useQuizzes } from '@/features/quizzes/queries';
import { Eyebrow, SubjectHero } from '@/features/student/parts';
import { useFeature } from '@/lib/useFeature';
import type { ContentSubject } from '@/services/contentApi';

import { useContentList } from './queries';
import {
  AssignmentItem,
  ClassNoteRow,
  DoubtItem,
  NoteRow,
  QuizItem,
  RecordingCard,
} from './studentRows';

type Show = 'all' | 'notes' | 'recordings' | 'classNotes' | 'assignments' | 'quizzes' | 'doubts';

/** "Ask a doubt" for a subject (canvas S-Subject, S-Chapter). */
export const askDoubtPath = (subject: Pick<ContentSubject, 'batchId' | 'subjectId'>) =>
  ({
    pathname: '/student/classroom/doubt/new',
    params: { batchId: subject.batchId, subjectId: subject.subjectId },
  }) as never;

/**
 * Everything for one subject, as a student sees it (canvas S-Subject with
 * S-Chapter's chips, and the right side of W-S-Classroom): the subject
 * banner, a chip per kind, then notes, recordings, class notes,
 * assignments, quizzes and doubts. The app keeps no chapters, so the
 * subject holds what the canvas shows per chapter.
 */
export function StudentSubjectContent({
  subject,
  teacher,
  wide = false,
}: {
  subject: ContentSubject;
  teacher?: string;
  wide?: boolean;
}) {
  const { t } = useTranslation();
  const quizzesOn = useFeature('quizzes');
  const doubtsOn = useFeature('doubtForum');
  const [show, setShow] = useState<Show>('all');
  const list = useContentList(subject.batchId, subject.subjectId);
  const assignments = useAssignments(subject.batchId, subject.subjectId);
  const quizzes = useQuizzes(subject.batchId, subject.subjectId, quizzesOn);
  const doubts = useDoubts(subject.batchId, subject.subjectId, doubtsOn);
  const items = list.data ?? [];
  const notes = items.filter((item) => item.kind === 'note');
  const recordings = items.filter((item) => item.kind === 'recording');
  const classNotes = items.filter((item) => item.kind === 'class_note');
  const work = assignments.data ?? [];
  const quizRows = quizzes.data ?? [];
  const doubtRows = doubts.data ?? [];
  const answered = doubtRows.filter((row) => row.answeredAt !== null).length;

  const chips: { value: Show; label: string }[] = [
    { value: 'all', label: t('common.all') },
    { value: 'notes', label: t('content.student.notes') },
    { value: 'recordings', label: t('content.student.recordings') },
    { value: 'classNotes', label: t('content.student.classNotes') },
    { value: 'assignments', label: t('content.student.assignments') },
    ...(quizzesOn ? [{ value: 'quizzes' as const, label: t('content.student.quizzes') }] : []),
    ...(doubtsOn ? [{ value: 'doubts' as const, label: t('content.student.doubts') }] : []),
  ];
  const shows = (kind: Show) => show === 'all' || show === kind;

  /** A titled group: an eyebrow and rows (phone), a card with a header (wide). */
  const group = (kind: Show, title: string, count: number, rows: ReactNode, flat = true) => {
    if (!shows(kind) || count === 0) return null;
    if (wide) {
      return (
        <Card key={kind} padded={false}>
          <View className="flex-row items-center justify-between px-4 pb-2 pt-4">
            <Text className="font-bold">{title}</Text>
            <Text variant="caption" tone="muted">
              {String(count)}
            </Text>
          </View>
          {rows}
        </Card>
      );
    }
    return (
      <Fragment key={kind}>
        <Eyebrow>{title}</Eyebrow>
        {flat ? <Card padded={false}>{rows}</Card> : rows}
      </Fragment>
    );
  };

  const counts = { notes, recordings, classNotes, work, quizRows, doubtRows };
  const empty =
    (show === 'all' && Object.values(counts).every((rows) => rows.length === 0)) ||
    (show === 'notes' && notes.length === 0) ||
    (show === 'recordings' && recordings.length === 0) ||
    (show === 'classNotes' && classNotes.length === 0) ||
    (show === 'assignments' && work.length === 0) ||
    (show === 'quizzes' && quizRows.length === 0) ||
    (show === 'doubts' && doubtRows.length === 0);

  return (
    <View className="gap-3 tablet:gap-3.5">
      <SubjectHero
        name={subject.subjectName}
        title={subject.subjectName}
        sub={[teacher, subject.batchName].filter(Boolean).join(' · ')}
      />
      <ScrollView horizontal showsHorizontalScrollIndicator={false}>
        <View className="flex-row gap-2 py-0.5" accessibilityRole="radiogroup">
          {chips.map((chip) => (
            <Chip
              key={chip.value}
              label={chip.label}
              selected={show === chip.value}
              onPress={() => setShow(chip.value)}
            />
          ))}
        </View>
      </ScrollView>
      <QueryView
        pending={list.isPending || assignments.isPending}
        error={list.isError || assignments.isError}
        onRetry={() => {
          void list.refetch();
          void assignments.refetch();
        }}
      >
        {group(
          'notes',
          t('content.student.notes'),
          notes.length,
          notes.map((item, index) => <NoteRow key={item.id} item={item} divider={index > 0} />),
        )}
        {group(
          'recordings',
          t('content.student.recordingsTitle'),
          recordings.length,
          wide ? (
            recordings.map((item) => <RecordingCard key={item.id} item={item} row />)
          ) : (
            <View className="gap-3">
              {recordings.map((item) => (
                <RecordingCard key={item.id} item={item} />
              ))}
            </View>
          ),
          wide,
        )}
        {group(
          'classNotes',
          t('content.student.classNotes'),
          classNotes.length,
          classNotes.map((item, index) => (
            <ClassNoteRow key={item.id} item={item} divider={index > 0} />
          )),
        )}
        {group(
          'assignments',
          t('content.student.assignments'),
          work.length,
          work.map((row, index) => <AssignmentItem key={row.id} row={row} divider={index > 0} />),
        )}
        {group(
          'quizzes',
          t('content.student.quizzes'),
          quizRows.length,
          quizRows.map((row, index) => <QuizItem key={row.id} row={row} divider={index > 0} />),
        )}
        {show === 'all' && doubtRows.length > 0 ? (
          <>
            {wide ? null : <Eyebrow>{t('content.student.doubts')}</Eyebrow>}
            <Card
              onPress={() => setShow('doubts')}
              accessibilityLabel={t('content.student.doubtsHere')}
              className="flex-row items-center gap-3"
            >
              <IconTile icon={MessageCircleQuestion} tone="b" />
              <View className="min-w-0 flex-1">
                <Text className="font-bold">{t('content.student.doubtsHere')}</Text>
                <Text variant="small" tone="muted">
                  {t('content.student.doubtsLine', { count: doubtRows.length, answered })}
                </Text>
              </View>
              <Icon icon={ChevronRight} size={20} tone="muted" />
            </Card>
          </>
        ) : show === 'doubts' ? (
          group(
            'doubts',
            t('content.student.doubts'),
            doubtRows.length,
            doubtRows.map((row, index) => <DoubtItem key={row.id} row={row} divider={index > 0} />),
          )
        ) : null}
        {empty ? (
          wide ? (
            <Card className="items-center">
              <Text className="font-bold">{t('content.student.emptyTitle')}</Text>
              <Text variant="small" tone="muted" className="text-center">
                {t('content.student.empty')}
              </Text>
            </Card>
          ) : (
            <View className="items-center gap-1.5 rounded-card border border-dashed border-strong px-4 py-8">
              <Text variant="heading">{t('content.student.emptyTitle')}</Text>
              <Text variant="small" tone="muted" className="text-center">
                {t('content.student.empty')}
              </Text>
            </View>
          )
        ) : null}
      </QueryView>
      {doubtsOn ? (
        <Button
          label={t('doubts.ask')}
          icon={MessageSquarePlus}
          variant="outline"
          fullWidth
          onPress={() => router.push(askDoubtPath(subject))}
          className="mt-1"
        />
      ) : null}
    </View>
  );
}
