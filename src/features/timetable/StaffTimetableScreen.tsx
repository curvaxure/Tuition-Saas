import { router, useLocalSearchParams } from 'expo-router';
import { CalendarDays } from 'lucide-react-native';
import { useTranslation } from 'react-i18next';
import { View } from 'react-native';

import { QueryView } from '@/components/editor';
import { Banner, EmptyState, Segmented, Select } from '@/components/ui';
import { useSession } from '@/features/auth/SessionProvider';
import { useBatches } from '@/features/setup/queries';
import { useWorkingBranch } from '@/features/setup/parts';
import { OfficePage } from '@/features/office';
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
 * Office staff and Centre head timetable (canvas A-Timetable,
 * W-A-Timetable): one batch at a time, its week (?section=week) or who
 * teaches it (?section=teachers). The batch chip and the Week / Teachers
 * segments share the top line (the chip stretches on phones). The batch
 * is kept in the address (?batch=).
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
    <OfficePage>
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
          <View className="gap-3 tablet:gap-4.5">
            {canEdit ? <LectureRequestsQueue branchId={branchId} /> : null}
            <View className="flex-row items-center gap-2.5">
              <View className="min-w-0 flex-1 tablet:flex-none">
                <Select
                  label={t('timetable.batch')}
                  value={batch.id}
                  onChange={(value) => router.setParams({ batch: value })}
                  options={active.map((entry) => ({ value: entry.id, label: entry.name }))}
                />
              </View>
              <Segmented
                label={t('timetable.sectionsLabel')}
                className="w-36 tablet:w-switch-row"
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
    </OfficePage>
  );
}
