import { Check } from 'lucide-react-native';
import { useTranslation } from 'react-i18next';
import { View } from 'react-native';

import { FileViewer } from '@/components/files/FileViewer';
import { Card, Icon, StatusLabel, Text } from '@/components/ui';
import { formatDayShort, formatIstTime, istDate } from '@/lib/dates';
import type { AnswerFile } from '@/services/assignmentsApi';

import { formatMarks } from './schema';

/** "Mon, 16 Dec, 3:20 pm". */
export const atTime = (at: string) => `${formatDayShort(istDate(at))}, ${formatIstTime(at)}`;

/** The files of a turned-in answer. */
export function AnswerFileList({ files }: { files: AnswerFile[] }) {
  const { t } = useTranslation();
  return (
    <View className="gap-2">
      {files.map((file, index) => (
        <FileViewer
          key={file.id}
          fileId={file.id}
          label={t('assignments.answerFile', { number: index + 1 })}
        />
      ))}
    </View>
  );
}

/** Canvas green "Submitted" card: a filled check, when, and how many files. */
export function TurnedInCard({ at, late, files }: { at: string; late: boolean; files: number }) {
  const { t } = useTranslation();
  return (
    <Card tone="success" className="flex-row items-center gap-3">
      <View aria-hidden className="h-11 w-11 items-center justify-center rounded-full bg-success">
        <Icon icon={Check} size={22} tone="onInk" />
      </View>
      <View className="min-w-0 flex-1">
        <Text className="font-bold">
          {late ? t('assignments.status.submittedLate') : t('assignments.status.submitted')}
        </Text>
        <Text variant="small" tone="secondary">
          {`${atTime(at)} · ${t('assignments.student.files', { count: files })}`}
        </Text>
      </View>
    </Card>
  );
}

/** Canvas "Teacher's reply" card: marks or "Not graded yet". */
export function ReplyCard({
  marks,
  max,
  reply,
  teacher,
  duePassed = false,
}: {
  marks: number | null;
  max: number;
  reply: string | null;
  teacher: string;
  /** After the due date it no longer promises "after the due date". */
  duePassed?: boolean;
}) {
  const { t } = useTranslation();
  return (
    <Card>
      <View className="flex-row items-center justify-between gap-2">
        <Text variant="heading">{t('assignments.teacherReply')}</Text>
        {marks === null ? (
          <StatusLabel status="pending" label={t('assignments.student.notGraded')} />
        ) : (
          <StatusLabel
            status="approved"
            label={t('assignments.status.graded', { marks: formatMarks(marks), max })}
          />
        )}
      </View>
      <Text variant="small" tone={reply ? 'secondary' : 'muted'}>
        {reply ??
          (marks === null
            ? t(duePassed ? 'assignments.student.gradeSoon' : 'assignments.student.gradeLater', {
                name: teacher,
              })
            : '')}
      </Text>
    </Card>
  );
}
