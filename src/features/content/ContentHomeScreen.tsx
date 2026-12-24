import { router } from 'expo-router';
import { BookOpen, Building2 } from 'lucide-react-native';
import { useTranslation } from 'react-i18next';

import { PageBody, QueryView } from '@/components/editor';
import { EmptyState, Heading, Text } from '@/components/ui';
import { useWorkingBranch } from '@/features/setup/parts';
import { useActiveYear } from '@/features/shell/useActiveYear';

import { SubjectList } from './parts';
import { useContentSubjects } from './queries';

export type ContentSection = 'student' | 'teacher' | 'staff';

/** Where each section keeps its content pages. */
export const CONTENT_FOLDER = {
  student: 'classroom',
  teacher: 'classes',
  staff: 'content',
} as const satisfies Record<ContentSection, string>;

/** The scope a section asks content for: staff use the top bar's branch and year. */
export function useContentScope(section: ContentSection) {
  const working = useWorkingBranch();
  const { year } = useActiveYear();
  const staff = section === 'staff';
  return {
    branchId: staff ? working.branchId : null,
    yearId: staff ? (year?.id ?? null) : null,
    ready: !staff || (!working.loading && working.branchId !== null && year !== undefined),
    needsBranch: staff && !working.loading && working.branchId === null,
  };
}

/**
 * Student Classroom, teacher Classes and Admin Content: the batches and
 * subjects with their notes, recordings and class notes.
 */
export function ContentHomeScreen({ section }: { section: ContentSection }) {
  const { t } = useTranslation();
  const scope = useContentScope(section);
  const subjects = useContentSubjects(scope.branchId, scope.yearId, scope.ready);
  const rows = subjects.data ?? [];

  return (
    <PageBody>
      <Heading variant="title">{t(`content.home.${section}`)}</Heading>
      <Text tone="secondary" className="max-w-reading">
        {t(`content.home.${section}About`)}
      </Text>
      {scope.needsBranch ? (
        <EmptyState icon={Building2} message={t('content.pickBranch')} />
      ) : (
        <QueryView
          pending={!scope.ready || subjects.isPending}
          error={subjects.isError}
          onRetry={() => void subjects.refetch()}
        >
          {rows.length === 0 ? (
            <EmptyState icon={BookOpen} message={t(`content.home.${section}None`)} />
          ) : (
            <SubjectList
              subjects={rows}
              showBatch={section !== 'student'}
              onOpen={(subject) =>
                router.push({
                  pathname: `/${section}/${CONTENT_FOLDER[section]}/[batchId]/[subjectId]`,
                  params: { batchId: subject.batchId, subjectId: subject.subjectId },
                } as never)
              }
            />
          )}
        </QueryView>
      )}
    </PageBody>
  );
}
