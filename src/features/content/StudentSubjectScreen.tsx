import { useLocalSearchParams } from 'expo-router';
import { BookOpen } from 'lucide-react-native';
import { useTranslation } from 'react-i18next';

import { QueryView } from '@/components/editor';
import { EmptyState } from '@/components/ui';
import { PageHeader, StudentBody } from '@/features/student/parts';
import { useBreakpoint } from '@/lib/useBreakpoint';

import { useSubjectTeachers } from './StudentClassroomScreen';
import { StudentSubjectContent } from './StudentSubjectContent';
import { useContentSubjects } from './queries';

/** One subject of a student's Classroom (canvas S-Subject and S-Chapter). */
export function StudentSubjectScreen() {
  const { t } = useTranslation();
  const wide = useBreakpoint() !== 'phone';
  const { batchId = '', subjectId = '' } = useLocalSearchParams<{
    batchId: string;
    subjectId: string;
  }>();
  const subjects = useContentSubjects(null, null);
  const teachers = useSubjectTeachers();
  const subject = subjects.data?.find(
    (row) => row.batchId === batchId && row.subjectId === subjectId,
  );
  return (
    <StudentBody reading={!wide}>
      <PageHeader
        title={subject?.subjectName ?? t('content.home.student')}
        fallback="/student/classroom"
      />
      <QueryView
        pending={subjects.isPending}
        error={subjects.isError}
        onRetry={() => void subjects.refetch()}
      >
        {subject ? (
          <StudentSubjectContent
            subject={subject}
            teacher={teachers.get(subject.subjectId)}
            wide={wide}
          />
        ) : (
          <EmptyState icon={BookOpen} message={t('content.student.notFound')} />
        )}
      </QueryView>
    </StudentBody>
  );
}
