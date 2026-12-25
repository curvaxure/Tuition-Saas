// Rows of a student's subject page (canvas S-Chapter, W-S-Classroom):
// notes, recordings, class notes, assignments, quizzes and doubts, each a
// `.row` with its coloured `.ico` tile and a status on the right.
import { router } from 'expo-router';
import {
  ClipboardList,
  CircleHelp,
  FileText,
  MessageCircleQuestion,
  NotebookPen,
  Play,
} from 'lucide-react-native';
import { memo, useState } from 'react';
import { useTranslation } from 'react-i18next';
import { Pressable, View } from 'react-native';

import { FileViewer } from '@/components/files/FileViewer';
import { Button, Icon, IconTile, ListItem, Text, useToast } from '@/components/ui';
import { MyStatus } from '@/features/assignments/AssignmentsTab';
import { DoubtStatus, doubtPath } from '@/features/doubts/DoubtsTab';
import { QuizStatus, quizPath } from '@/features/quizzes/QuizzesTab';
import { formatDate, formatDayShort, istDate } from '@/lib/dates';
import { toAppError } from '@/lib/errors';
import { formatBytes } from '@/lib/files';
import type { AssignmentRow } from '@/services/assignmentsApi';
import type { ContentItem } from '@/services/contentApi';
import type { DoubtRow } from '@/services/doubtsApi';
import { openFile } from '@/services/openFile';
import type { QuizRow } from '@/services/quizzesApi';

import { RecordingPlayer } from './RecordingPlayer';

const day = (at: string) => formatDate(istDate(at));

export const NoteRow = memo(function NoteRow({
  item,
  divider,
}: {
  item: ContentItem;
  divider: boolean;
}) {
  const { t } = useTranslation();
  const toast = useToast();
  return (
    <ListItem
      left={<IconTile icon={FileText} tone="y" />}
      title={item.title ?? ''}
      subtitle={[formatBytes(item.fileSize ?? 0), item.authorName, day(item.createdAt)].join(' · ')}
      divider={divider}
      onPress={() =>
        item.fileId
          ? void openFile(item.fileId).catch((error: unknown) =>
              toast.show(t(toAppError(error).messageKey), 'error'),
            )
          : undefined
      }
    />
  );
});

/** When a recording was made: its lecture's day, or the day it was added. */
function recordedOn(item: ContentItem): string {
  return day(item.lectureStartsAt ?? item.createdAt);
}

/**
 * Phones (canvas S-Chapter): a dark video card with the red play tile, the
 * title and "Watch"; it plays inside the app. Wide (W-S-Classroom): a row.
 */
export function RecordingCard({ item, row = false }: { item: ContentItem; row?: boolean }) {
  const { t } = useTranslation();
  const [playing, setPlaying] = useState(false);
  const title = item.title ?? '';
  const sub = t('content.student.recorded', { date: recordedOn(item) });
  const watch = (
    <Button
      label={playing ? t('content.student.close') : t('content.student.watch')}
      icon={Play}
      variant="secondary"
      size="sm"
      accessibilityHint={playing ? t('content.recording.close') : t('content.recording.play')}
      onPress={() => setPlaying(!playing)}
    />
  );
  const player =
    playing && item.youtubeId ? (
      <View className="px-4 pb-4">
        <RecordingPlayer videoId={item.youtubeId} title={title} />
      </View>
    ) : null;
  if (row) {
    return (
      <View>
        <ListItem
          left={<IconTile icon={Play} tone="r" />}
          title={title}
          subtitle={sub}
          right={watch}
        />
        {player}
      </View>
    );
  }
  return (
    <View className="overflow-hidden rounded-card border border-default bg-surface">
      {playing && item.youtubeId ? (
        <RecordingPlayer videoId={item.youtubeId} title={title} />
      ) : (
        <Pressable
          accessibilityRole="button"
          accessibilityLabel={title}
          accessibilityHint={t('content.recording.play')}
          onPress={() => setPlaying(true)}
          className="h-24 items-center justify-center bg-ink"
        >
          <View className="h-13 w-13 items-center justify-center rounded-xl bg-error">
            <Icon icon={Play} size={24} tone="onInk" />
          </View>
        </Pressable>
      )}
      <View className="flex-row items-center justify-between gap-2.5 px-3.5 py-3">
        <View className="min-w-0 flex-1">
          <Text className="font-bold" numberOfLines={2}>
            {title}
          </Text>
          <Text variant="small" tone="muted">
            {sub}
          </Text>
        </View>
        {watch}
      </View>
    </View>
  );
}

/** A class note: tap to read its text and see the photo of the board. */
export function ClassNoteRow({ item, divider }: { item: ContentItem; divider: boolean }) {
  const { t } = useTranslation();
  const [open, setOpen] = useState(false);
  return (
    <View>
      <ListItem
        left={<IconTile icon={NotebookPen} tone="g" />}
        title={
          item.lectureStartsAt
            ? t('content.student.classNoteOf', {
                date: formatDayShort(istDate(item.lectureStartsAt)),
              })
            : t('content.classNote.title')
        }
        subtitle={t('content.student.from', { name: item.authorName })}
        divider={divider}
        accessibilityHint={t('content.student.readNote')}
        onPress={() => setOpen(!open)}
      />
      {open ? (
        <View className="gap-3 px-4 pb-4">
          {item.body ? <Text tone="secondary">{item.body}</Text> : null}
          {item.fileId ? (
            <FileViewer fileId={item.fileId} label={t('content.classNote.photo')} />
          ) : null}
        </View>
      ) : null}
    </View>
  );
}

export const AssignmentItem = memo(function AssignmentItem({
  row,
  divider,
}: {
  row: AssignmentRow;
  divider: boolean;
}) {
  const { t } = useTranslation();
  return (
    <ListItem
      left={<IconTile icon={ClipboardList} tone="b" />}
      title={row.title}
      subtitle={
        row.mySubmittedAt
          ? t('content.student.submitted', { date: day(row.mySubmittedAt) })
          : t('content.student.due', { date: formatDayShort(istDate(row.dueAt)) })
      }
      right={<MyStatus row={row} />}
      divider={divider}
      onPress={() =>
        router.push({
          pathname: '/student/classroom/assignment/[id]',
          params: { id: row.id },
        } as never)
      }
    />
  );
});

export const QuizItem = memo(function QuizItem({
  row,
  divider,
}: {
  row: QuizRow;
  divider: boolean;
}) {
  const { t } = useTranslation();
  return (
    <ListItem
      left={<IconTile icon={CircleHelp} tone="p" />}
      title={row.title}
      subtitle={t('content.student.quizLine', {
        count: row.questions,
        date: formatDayShort(istDate(row.closesAt)),
      })}
      right={<QuizStatus row={row} section="student" />}
      divider={divider}
      onPress={() => router.push(quizPath('student', row.id))}
    />
  );
});

export const DoubtItem = memo(function DoubtItem({
  row,
  divider,
}: {
  row: DoubtRow;
  divider: boolean;
}) {
  const { t } = useTranslation();
  return (
    <ListItem
      left={<IconTile icon={MessageCircleQuestion} tone="b" />}
      title={row.body}
      subtitle={[
        row.mine ? t('doubts.you') : row.studentName || t('doubts.aStudent'),
        day(row.createdAt),
        t('doubts.replies', { count: row.replies }),
      ].join(' · ')}
      right={<DoubtStatus row={row} />}
      divider={divider}
      onPress={() => router.push(doubtPath('student', row.id))}
    />
  );
});
