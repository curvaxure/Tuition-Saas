import { ImageIcon } from 'lucide-react-native';
import { useTranslation } from 'react-i18next';
import { View } from 'react-native';

import { Icon, Text } from '@/components/ui';
import type { BranchDetail } from '@/services/setupApi';

import { LogoField } from './LogoField';
import { useBranchDetails, useSetBranchLogo } from './queries';

/**
 * A branch's own logo (SuperAdmin). Optional: without one, the branch's
 * receipts use the organisation logo (OrgLogo).
 */
export function BranchLogo({ branch: opened }: { branch: BranchDetail | null }) {
  const { t } = useTranslation();
  const setLogo = useSetBranchLogo();
  // The editor keeps the branch as it was opened; the logo is saved on its
  // own, so read the current one from the list.
  const branches = useBranchDetails();
  const branch = (opened && branches.data?.find((b) => b.id === opened.id)) ?? opened;

  return (
    <View className="gap-2">
      <Text variant="small" tone="secondary" className="font-semibold">
        {t('setup.branches.logo')}
      </Text>
      {!branch ? (
        <View className="flex-row items-center gap-2">
          <Icon icon={ImageIcon} tone="muted" />
          <Text variant="small" tone="muted" className="flex-1">
            {t('setup.branches.logoNewBranch')}
          </Text>
        </View>
      ) : (
        <LogoField
          fileId={branch.logoFileId}
          alt={t('setup.branches.logoAlt', { name: branch.name })}
          target={{ area: 'logo', branchId: branch.id }}
          onSet={(fileId) => setLogo.mutateAsync({ branchId: branch.id, fileId })}
          saving={setLogo.isPending}
          emptyText={t('setup.branches.noLogo')}
          hint={t('setup.branches.logoHint')}
        />
      )}
    </View>
  );
}
