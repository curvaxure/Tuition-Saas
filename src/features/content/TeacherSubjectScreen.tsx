import { useLocalSearchParams } from 'expo-router';
import { X } from 'lucide-react-native';
import { useTranslation } from 'react-i18next';

import { QueryView } from '@/components/editor';
import { EmptyState } from '@/components/ui';
import { TeacherPage, usePageHead } from '@/features/teacher/parts';

import { useContentSubjects, useLibrarySubjects } from './queries';
import { className, TeacherSubjectBody } from './TeacherSubjectBody';

/**
 * One of the teacher's classes on its own page (canvas T-Subject /
 * T-Chapter), or another batch's notes and recordings from the shared
 * library, read only.
 */
export function TeacherSubjectScreen() {
  const { t } = useTranslation();
  const { batchId = '', subjectId = '' } = useLocalSearchParams<{
    batchId: string;
    subjectId: string;
  }>();
  const subjects = useContentSubjects(null, null);
  const library = useLibrarySubjects();
  const same = (row: { batchId: string; subjectId: string }) =>
    row.batchId === batchId && row.subjectId === subjectId;
  const subject = subjects.data?.find(same) ?? library.data?.find(same);
  usePageHead({
    title: subject ? className(subject) : t('content.home.teacher'),
    sub: t('content.teacher.library'),
  });
  return (
    <TeacherPage>
      <QueryView
        pending={subjects.isPending || (!subject && library.isPending)}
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
