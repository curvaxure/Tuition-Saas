import { Building2 } from 'lucide-react-native';
import { useTranslation } from 'react-i18next';
import { View } from 'react-native';

import { Icon, Select, Text } from '@/components/ui';
import { cn } from '@/lib/cn';
import type { Role } from '@/services/api';
import { useScope } from '@/stores/scope';

import { useBranches } from './queries';
import { useActiveYear } from './useActiveYear';

const ALL = 'all';

/**
 * Staff filters (ui-context.md): the Centre head picks "All branches" or
 * one branch; Office staff see their branch as a fixed chip. The year
 * picker defaults to the current academic year. Canvas .fchip chips:
 * 36 high on wide screens, 32 with 13 px text in the phone top bar
 * (A-Dashboard, W-A-Dashboard). `only` shows one of the two.
 */
export function ScopePickers({
  role,
  className,
  size = 'md',
  only,
}: {
  role: Role;
  className?: string;
  size?: 'sm' | 'md';
  only?: 'branch' | 'year';
}) {
  const { t } = useTranslation();
  const branches = useBranches();
  const { branchId, setBranch, setYear } = useScope();
  const { year, years } = useActiveYear();

  return (
    <View className={cn('flex-row items-center gap-2', className)}>
      {only === 'year' ? null : role === 'super_admin' ? (
        <Select
          icon={Building2}
          size={size}
          label={t('shell.branch')}
          value={branchId ?? ALL}
          onChange={(value) => setBranch(value === ALL ? null : value)}
          options={[
            { value: ALL, label: t('shell.allBranches') },
            ...(branches.data ?? []).map((branch) => ({ value: branch.id, label: branch.name })),
          ]}
          className="shrink"
        />
      ) : branches.data?.[0] ? (
        <View
          accessibilityLabel={`${t('shell.branch')}: ${branches.data[0].name}`}
          className={cn(
            'shrink flex-row items-center gap-1.5 rounded-full border border-strong bg-surface',
            size === 'sm' ? 'min-h-8 px-2.5' : 'min-h-9 px-3.5',
          )}
        >
          <Icon icon={Building2} size={16} tone="secondary" />
          <Text
            variant={size === 'sm' ? 'small' : 'label'}
            tone="secondary"
            numberOfLines={1}
            className="shrink font-semibold"
          >
            {branches.data[0].name}
          </Text>
        </View>
      ) : null}
      {year && only !== 'branch' ? (
        <Select
          size={size}
          label={t('shell.year')}
          value={year.id}
          onChange={setYear}
          options={years.map((entry) => ({
            value: entry.id,
            label: entry.isCurrent ? t('shell.currentYear', { label: entry.label }) : entry.label,
          }))}
        />
      ) : null}
    </View>
  );
}
