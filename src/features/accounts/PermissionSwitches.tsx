import { useTranslation } from 'react-i18next';
import { View } from 'react-native';

import { ChoiceChips } from '@/components/editor';
import { Switch, Text } from '@/components/ui';
import { PERMISSION_PRESETS } from '@/services/accountsApi';
import { ADMIN_PERMISSIONS, type AdminPermission } from '@/services/api';

type Preset = keyof typeof PERMISSION_PRESETS | 'custom';

function presetOf(value: readonly AdminPermission[]): Preset {
  const sorted = [...value].sort().join();
  const match = (Object.keys(PERMISSION_PRESETS) as (keyof typeof PERMISSION_PRESETS)[]).find(
    (key) => [...PERMISSION_PRESETS[key]].sort().join() === sorted,
  );
  return match ?? 'custom';
}

/**
 * An Admin's switches (ui-context.md "SuperAdmin: Admin account and
 * permissions"): a preset to start from, then one switch per area with a
 * line saying what it allows.
 */
export function PermissionSwitches({
  value,
  onChange,
}: {
  value: AdminPermission[];
  onChange: (value: AdminPermission[]) => void;
}) {
  const { t } = useTranslation();
  const preset = presetOf(value);
  return (
    <View className="gap-2">
      <Text variant="bodyStrong">{t('accounts.permissions.title')}</Text>
      <ChoiceChips<Preset>
        label={t('accounts.permissions.presets')}
        value={preset}
        onChange={(next) => {
          if (next !== 'custom') onChange([...PERMISSION_PRESETS[next]]);
        }}
        options={[
          { value: 'branchManager', label: t('accounts.presets.branchManager') },
          { value: 'frontDesk', label: t('accounts.presets.frontDesk') },
          { value: 'academicCoordinator', label: t('accounts.presets.academicCoordinator') },
          { value: 'custom', label: t('accounts.presets.custom') },
        ]}
      />
      <View>
        {ADMIN_PERMISSIONS.map((permission) => (
          <Switch
            key={permission}
            label={t(`accounts.permissions.${permission}`)}
            description={t(`accounts.permissionHints.${permission}`)}
            value={value.includes(permission)}
            onValueChange={(on) =>
              onChange(
                on
                  ? ADMIN_PERMISSIONS.filter((p) => p === permission || value.includes(p))
                  : value.filter((p) => p !== permission),
              )
            }
          />
        ))}
      </View>
    </View>
  );
}
