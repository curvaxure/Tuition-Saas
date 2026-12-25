import { router, useLocalSearchParams } from 'expo-router';
import { CalendarDays } from 'lucide-react-native';
import { useTranslation } from 'react-i18next';
import { View } from 'react-native';

import { ChoiceChips, PageBody, QueryView } from '@/components/editor';
import { Banner, EmptyState, Select } from '@/components/ui';
import { useSession } from '@/features/auth/SessionProvider';
import { useBatches } from '@/features/setup/queries';
import { useWorkingBranch } from '@/features/setup/parts';
import { useActiveYear } from '@/features/shell/useActiveYear';

import { LectureRequestsQueue } from '@/features/policies/LectureRequestsQueue';

import { AssignmentsSection } from './AssignmentsSection';
import { WeekSection } from './WeekSection';

const SECTIONS = ['week', 'teachers'] as const;
type Section = (typeof SECTIONS)[number];

function isSection(value: unknown): value is Section {
  return typeof value === 'string' && (SECTIONS as readonly string[]).includes(value);
}

/** Whether the signed-in person may change the timetable (Academics switch). */
export function useCanEditTimetable(): boolean {
  const { state } = useSession();
  const { isPastYear } = useActiveYear();
  if (state.status !== 'signedIn') return false;
  const { role, levels } = state.user.profile;
  if (role === 'super_admin') return true;
  return role === 'admin' && levels.timetable >= 2 && !isPastYear;
}

/**
 * Admin and SuperAdmin timetable: one batch at a time, its week
 * (?section=week) or who teaches it (?section=teachers). The batch picker
 * and the Week / Teachers tabs share the top line. The batch is
 * kept in the address (?batch=).
 */
export function StaffTimetableScreen() {
  const { t } = useTranslation();
  const params = useLocalSearchParams<{ section?: string; batch?: string }>();
  const section: Section = isSection(params.section) ? params.section : 'week';
  const { branchId, loading } = useWorkingBranch();
  const { year } = useActiveYear();
  const batches = useBatches(branchId, year?.id);
  const canEdit = useCanEditTimetable();

  const active = (batches.data ?? []).filter((batch) => batch.isActive);
  const batch = active.find((entry) => entry.id === params.batch) ?? active[0];

  return (
    <PageBody>
      <QueryView
        pending={loading || (branchId !== null && batches.isPending)}
        error={batches.isError}
        onRetry={() => void batches.refetch()}
      >
        {!branchId ? (
          <Banner tone="info" message={t('timetable.pickBranch')} />
        ) : !year || !batch ? (
          <EmptyState icon={CalendarDays} message={t('timetable.noBatches')} />
        ) : (
          <View className="gap-4">
            {canEdit ? <LectureRequestsQueue branchId={branchId} /> : null}
            <View className="flex-row items-center gap-3">
              <Select
                label={t('timetable.batch')}
                value={batch.id}
                onChange={(value) => router.setParams({ batch: value })}
                options={active.map((entry) => ({ value: entry.id, label: entry.name }))}
              />
              <ChoiceChips
                label={t('timetable.sectionsLabel')}
                oneLine
                options={SECTIONS.map((value) => ({
                  value,
                  label: t(`timetable.sections.${value}`),
                }))}
                value={section}
                onChange={(value) => router.setParams({ section: value })}
              />
            </View>
            {section === 'teachers' ? (
              <AssignmentsSection key={batch.id} batch={batch} year={year} canEdit={canEdit} />
            ) : (
              <WeekSection key={batch.id} batch={batch} year={year} canEdit={canEdit} />
            )}
          </View>
        )}
      </QueryView>
    </PageBody>
  );
}
