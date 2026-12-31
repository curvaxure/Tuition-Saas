import { router, useLocalSearchParams } from 'expo-router';
import { CalendarDays, ClipboardList } from 'lucide-react-native';
import { useTranslation } from 'react-i18next';
import { View } from 'react-native';

import { QueryView } from '@/components/editor';
import { FileViewer } from '@/components/files/FileViewer';
import { Card, EmptyState, Icon, Text } from '@/components/ui';
import { useSubjectTeachers } from '@/features/content/StudentClassroomScreen';
import { PageHeader, StudentBody, SubjectTile } from '@/features/student/parts';
import { isGone } from '@/lib/errors';
import type { AssignmentDetail } from '@/services/assignmentsApi';

import { closeNote } from './AssignmentsTab';
import { useAssignment } from './queries';
import { StudentAnswer } from './StudentAnswer';
import { atTime } from './studentAnswerParts';

/**
 * A student's assignment (canvas S-Assignment): subject and teacher, the
 * title large, due time and marks, the instructions card with the
 * worksheet, then their answer: upload, turned in, or graded with the
 * teacher's reply.
 */
export function StudentAssignmentScreen() {
  const { t } = useTranslation();
  const { id = '' } = useLocalSearchParams<{ id: string }>();
  const assignment = useAssignment(id);
  const data = assignment.data;
  return (
    <QueryView
      pending={assignment.isPending}
      error={assignment.isError}
      onRetry={() => void assignment.refetch()}
      gone={isGone(assignment.error)}
      onBack={() =>
        router.canGoBack() ? router.back() : router.replace('/student/classroom' as never)
      }
    >
      {data ? (
        <StudentAnswer assignment={data} header={<Header data={data} />} />
      ) : (
        <StudentBody reading>
          <EmptyState icon={ClipboardList} message={t('assignments.none')} />
        </StudentBody>
      )}
    </QueryView>
  );
}

function Header({ data }: { data: AssignmentDetail }) {
  const { t } = useTranslation();
  const teachers = useSubjectTeachers();
  const teacher = teachers.get(data.subjectId) ?? data.authorName;
  const close = closeNote(data, t);
  return (
    <>
      <PageHeader title={t('assignments.student.title')} fallback="/student/classroom" />
      <View>
        <View className="flex-row items-center gap-2">
          <SubjectTile name={data.subjectName} size={36} />
          <Text variant="caption" tone="muted">
            {`${data.subjectName} · ${teacher}`}
          </Text>
        </View>
        <Text accessibilityRole="header" variant="display" className="mt-2.5">
          {data.title}
        </Text>
        <View className="mt-1.5 flex-row flex-wrap items-center gap-3.5">
          <View className="flex-row items-center gap-1">
            <Icon icon={CalendarDays} size={16} tone="muted" />
            <Text variant="small" tone="muted">
              {t('assignments.due', { when: atTime(data.dueAt) })}
            </Text>
          </View>
          <Text variant="small" tone="muted">
            {t('assignments.outOf', { max: data.maxMarks })}
          </Text>
        </View>
        {close ? (
          <Text variant="small" tone="muted" className="mt-1">
            {close}
          </Text>
        ) : null}
      </View>
      {data.instructions || data.fileId ? (
        <Card>
          <Text variant="heading">{t('assignments.student.instructions')}</Text>
          {data.instructions ? <Text tone="secondary">{data.instructions}</Text> : null}
          {data.fileId ? (
            <FileViewer fileId={data.fileId} label={t('assignments.worksheet')} />
          ) : null}
        </Card>
      ) : null}
    </>
  );
}
