import { router, useLocalSearchParams } from 'expo-router';
import { useTranslation } from 'react-i18next';
import { ScrollView, View } from 'react-native';

import { Banner, SkeletonList } from '@/components/ui';
import { ChoiceChips } from '@/components/editor';
import { useCanHandleFees } from '@/features/fees/queries';
import { useActiveYear } from '@/features/shell/useActiveYear';

import { BatchesSection } from './BatchesSection';
import { BrandingSection } from './BrandingSection';
import { ClassesSection } from './ClassesSection';
import { FeePlansSection } from './FeePlansSection';
import { HolidaysSection } from './HolidaysSection';
import { useWorkingBranch } from './parts';
import { RoomsSection } from './RoomsSection';
import { SubjectsSection } from './SubjectsSection';

// Canvas A-Setup chip row: Classes, Subjects, (Chapters), Batches, Rooms,
// Holidays, Fee plans, Branding. Chapters have no data in the app yet (gap,
// M6 office spec); Fee plans are each batch's fee (A-Setup-Fees).
const SECTIONS = [
  'classes',
  'subjects',
  'batches',
  'rooms',
  'holidays',
  'fees',
  'branding',
] as const;
type Section = (typeof SECTIONS)[number];

function isSection(value: unknown): value is Section {
  return typeof value === 'string' && (SECTIONS as readonly string[]).includes(value);
}

/**
 * Setup for Office staff (Academics switch) and the Centre head: classes,
 * subjects, batches, rooms, holidays and branding, each viewed, added,
 * edited and removed in place (canvas A-Setup*, W-A-Setup*). The part
 * shown is kept in the address (?section=), so it survives a reload.
 */
export function SetupScreen() {
  const { t } = useTranslation();
  const params = useLocalSearchParams<{ section?: string }>();
  const { branchId, branches, isSuperAdmin, loading } = useWorkingBranch();
  const canFees = useCanHandleFees();
  const { year, isPastYear } = useActiveYear();
  const requested: Section = isSection(params.section) ? params.section : 'classes';
  // Branding is the Centre head's (the centre's logo, colour and address);
  // fee plans need the Fees switch.
  const section: Section =
    (requested === 'branding' && !isSuperAdmin) || (requested === 'fees' && !canFees)
      ? 'classes'
      : requested;
  // Past years are read-only for Office staff (the database refuses too).
  const canEditYear = !isPastYear || isSuperAdmin;
  const needsBranch =
    section === 'rooms' || section === 'batches' || section === 'holidays' || section === 'fees';

  const chips: Section[] = [
    'classes',
    'subjects',
    'batches',
    'rooms',
    'holidays',
    ...(canFees ? (['fees'] as const) : []),
    ...(isSuperAdmin ? (['branding'] as const) : []),
  ];
  const nav = (
    <ChoiceChips<Section>
      label={t('setup.sectionsLabel')}
      oneLine
      options={chips.map((value) => ({ value, label: t(`setup.chips.${value}`) }))}
      value={section}
      onChange={(value) => router.setParams({ section: value })}
    />
  );

  if (loading) {
    return (
      <View className="w-full max-w-content gap-3 self-center px-4 pt-2 tablet:px-8">
        {nav}
        <SkeletonList />
      </View>
    );
  }
  if (section === 'branding') return <BrandingSection nav={nav} />;
  if (needsBranch && (!branchId || !year)) {
    return (
      <ScrollView contentContainerClassName="w-full max-w-content self-center gap-3 px-4 pb-7 pt-2 tablet:px-8">
        {nav}
        <Banner tone="info" message={t('setup.pickBranch')} />
      </ScrollView>
    );
  }
  if (section === 'subjects') {
    return (
      <SubjectsSection
        nav={nav}
        branches={branches}
        branchId={branchId}
        multiBranch={isSuperAdmin}
        year={year}
        canEditBatches={canEditYear}
      />
    );
  }
  if (section === 'rooms' && branchId) return <RoomsSection nav={nav} branchId={branchId} />;
  if (section === 'batches' && branchId && year) {
    return <BatchesSection nav={nav} branchId={branchId} year={year} canEdit={canEditYear} />;
  }
  if (section === 'fees' && branchId && year) {
    return (
      <FeePlansSection
        nav={nav}
        branchId={branchId}
        yearId={year.id}
        yearLabel={year.label}
        canEdit={canEditYear}
      />
    );
  }
  if (section === 'holidays' && branchId && year) {
    return <HolidaysSection nav={nav} branchId={branchId} year={year} canEdit={canEditYear} />;
  }
  return (
    <ClassesSection nav={nav} branches={branches} branchId={branchId} multiBranch={isSuperAdmin} />
  );
}
