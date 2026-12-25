import { useTranslation } from 'react-i18next';
import { View } from 'react-native';

import { ChoiceChips } from '@/components/editor';
import { Text } from '@/components/ui';
import { useBreakpoint } from '@/lib/useBreakpoint';
import {
  presetLevels,
  presetOf,
  STAFF_PERMISSIONS,
  STAFF_PRESET_NAMES,
  type StaffLevels,
  type StaffPermission,
  type StaffPreset,
} from '@/lib/staffLevels';

import { LevelPicker } from './LevelPicker';

type Choice = StaffPreset | 'custom';

/**
 * An office staff member's permissions (roles doc "Office staff presets"):
 * a preset to start from, then one None / View / Edit / Full control per
 * permission with a line saying what it covers. Changing one shows Custom.
 * Phones stack the control under the label; wider screens put it beside.
 */
export function StaffLevelsGrid({
  name,
  value,
  onChange,
  notInPlan = [],
}: {
  name: string;
  value: StaffLevels;
  onChange: (value: StaffLevels) => void;
  /** Permissions for features the centre's plan lacks (usePlanFeature): shown locked. */
  notInPlan?: readonly StaffPermission[];
}) {
  const { t } = useTranslation();
  const isPhone = useBreakpoint() === 'phone';
  const preset = presetOf(value);
  return (
    <View className="gap-3">
      <Text variant="caption" tone="muted" className="uppercase">
        {t('policies.staff.preset')}
      </Text>
      <ChoiceChips<Choice>
        label={t('policies.staff.preset')}
        value={preset}
        onChange={(next) => {
          if (next !== 'custom') onChange(presetLevels(next));
        }}
        options={[
          ...STAFF_PRESET_NAMES.map((p) => ({ value: p, label: t(`policies.presets.${p}`) })),
          { value: 'custom' as const, label: t('policies.presets.custom') },
        ]}
      />
      <Text variant="small" tone="secondary">
        {t(`policies.presetHints.${preset}`)}
      </Text>
      <Text variant="caption" tone="muted" className="uppercase">
        {t('policies.staff.whatCanDo', { name })}
      </Text>
      <View className="overflow-hidden rounded-card border border-default bg-surface">
        {STAFF_PERMISSIONS.map((permission, index) => (
          <View
            key={permission}
            className={`gap-2 px-4 py-3 ${isPhone ? '' : 'flex-row items-center gap-4'} ${
              index > 0 ? 'border-t border-default' : ''
            }`}
          >
            <View className={isPhone ? undefined : 'flex-1'}>
              <Text variant="bodyStrong">{t(`policies.permissions.${permission}`)}</Text>
              <Text variant="small" tone="muted">
                {notInPlan.includes(permission)
                  ? t('policies.staff.notInPlan')
                  : t(`policies.permissionHints.${permission}`)}
              </Text>
            </View>
            <View className={isPhone ? undefined : 'w-64'}>
              <LevelPicker
                label={t(`policies.permissions.${permission}`)}
                value={value[permission]}
                disabled={notInPlan.includes(permission)}
                onChange={(level) => onChange({ ...value, [permission]: level })}
              />
            </View>
          </View>
        ))}
      </View>
      <Text variant="small" tone="muted">
        {t('policies.staff.fullMeans')}
      </Text>
    </View>
  );
}
