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
 * Staff filters (ui-context.md): the SuperAdmin picks "All branches" or
 * one branch; an Admin sees their branch as a fixed chip. The year
 * picker defaults to the current academic year.
 */
export function ScopePickers({ role, className }: { role: Role; className?: string }) {
  const { t } = useTranslation();
  const branches = useBranches();
  const { branchId, setBranch, setYear } = useScope();
  const { year, years } = useActiveYear();

  return (
    <View className={cn('flex-row items-center gap-2', className)}>
      {role === 'super_admin' ? (
        <Select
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
          className="min-h-10 shrink flex-row items-center gap-2 rounded-md bg-subtle px-3"
        >
          <Icon icon={Building2} size={16} tone="secondary" />
          <Text variant="small" numberOfLines={1} className="shrink font-semibold">
            {branches.data[0].name}
          </Text>
        </View>
      ) : null}
      {year ? (
        <Select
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
