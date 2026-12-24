import { router, useLocalSearchParams } from 'expo-router';
import { useTranslation } from 'react-i18next';

import { Banner } from '@/components/ui';
import { useActiveYear } from '@/features/shell/useActiveYear';

import { BatchesSection } from './BatchesSection';
import { ClassesSection } from './ClassesSection';
import { HolidaysSection } from './HolidaysSection';
import { ChoiceChips, QueryView, PageBody } from '@/components/editor';
import { useWorkingBranch } from './parts';
import { RoomsSection } from './RoomsSection';
import { SubjectsSection } from './SubjectsSection';

const SECTIONS = ['classes', 'subjects', 'batches', 'holidays', 'rooms'] as const;
type Section = (typeof SECTIONS)[number];

function isSection(value: unknown): value is Section {
  return typeof value === 'string' && (SECTIONS as readonly string[]).includes(value);
}

/**
 * Setup for Admins (Academics switch) and the SuperAdmin: classes,
 * subjects, batches, holidays and rooms. The part shown is kept in the
 * address (?section=), so it survives a reload and can be linked.
 */
export function SetupScreen() {
  const { t } = useTranslation();
  const params = useLocalSearchParams<{ section?: string }>();
  const section: Section = isSection(params.section) ? params.section : 'classes';
  const { branchId, branches, isSuperAdmin, loading } = useWorkingBranch();
  const { year, isPastYear } = useActiveYear();
  // Past years are read-only for Admins (the database refuses too).
  const canEditYear = !isPastYear || isSuperAdmin;
  const needsBranch = section === 'rooms' || section === 'batches' || section === 'holidays';

  return (
    <PageBody>
      <ChoiceChips
        label={t('setup.sectionsLabel')}
        oneLine
        options={SECTIONS.map((value) => ({ value, label: t(`setup.${value}.title`) }))}
        value={section}
        onChange={(value) => router.setParams({ section: value })}
      />
      <QueryView pending={loading} error={false} onRetry={() => undefined}>
        {needsBranch && !branchId ? (
          <Banner tone="info" message={t('setup.pickBranch')} />
        ) : section === 'classes' ? (
          <ClassesSection branches={branches} branchId={branchId} multiBranch={isSuperAdmin} />
        ) : section === 'subjects' ? (
          <SubjectsSection
            branches={branches}
            branchId={branchId}
            multiBranch={isSuperAdmin}
            year={year}
            canEditBatches={canEditYear}
          />
        ) : section === 'rooms' && branchId ? (
          <RoomsSection branchId={branchId} />
        ) : section === 'batches' && branchId && year ? (
          <BatchesSection branchId={branchId} year={year} canEdit={canEditYear} />
        ) : section === 'holidays' && branchId && year ? (
          <HolidaysSection branchId={branchId} year={year} canEdit={canEditYear} />
        ) : null}
      </QueryView>
    </PageBody>
  );
}
