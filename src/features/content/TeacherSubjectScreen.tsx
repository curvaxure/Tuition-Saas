import { router, useLocalSearchParams } from 'expo-router';
import { X } from 'lucide-react-native';
import { useTranslation } from 'react-i18next';

import { QueryView } from '@/components/editor';
import { EmptyState } from '@/components/ui';
import { BackRow, TeacherPage } from '@/features/teacher/parts';

import { useContentSubjects } from './queries';
import { className, TeacherSubjectBody } from './TeacherSubjectBody';

/** One of the teacher's classes on its own page (canvas T-Subject / T-Chapter). */
export function TeacherSubjectScreen() {
  const { t } = useTranslation();
  const { batchId = '', subjectId = '' } = useLocalSearchParams<{
    batchId: string;
    subjectId: string;
  }>();
  const subjects = useContentSubjects(null, null);
  const subject = subjects.data?.find(
    (row) => row.batchId === batchId && row.subjectId === subjectId,
  );
  const goBack = () => (router.canGoBack() ? router.back() : router.replace('/teacher/classes'));
  return (
    <TeacherPage>
      <BackRow
        title={subject ? className(subject) : t('content.home.teacher')}
        sub={t('content.teacher.library')}
        onBack={goBack}
      />
      <QueryView
        pending={subjects.isPending}
        error={subjects.isError}
        onRetry={() => void subjects.refetch()}
      >
        {subject ? (
          <TeacherSubjectBody subject={subject} />
        ) : (
          <EmptyState icon={X} message={t('content.teacher.notFound')} />
        )}
      </QueryView>
    </TeacherPage>
  );
}
