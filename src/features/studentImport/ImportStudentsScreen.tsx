// Admin → Students → Import from Excel (SaaS unit M1d): the wizard's import
// on a page, for the branch picked at the top. Not in the canvas; drawn in
// its style (canvas Onboard "Import students").
import { useTranslation } from 'react-i18next';
import { View } from 'react-native';

import { PageBody } from '@/components/editor';
import { Banner, Text } from '@/components/ui';
import { useAccountRights } from '@/features/accounts/rights';
import { useWorkingBranch } from '@/features/setup/parts';
import { useShellHeader } from '@/features/shell/shellHeader';

import { StudentImport } from './StudentImport';

export function ImportStudentsScreen() {
  const { t } = useTranslation();
  const { branchId } = useWorkingBranch();
  const rights = useAccountRights('students');
  useShellHeader({ title: t('studentImport.pageTitle'), back: true, hideTabs: true });
  return (
    <PageBody>
      <View className="w-full max-w-wizard gap-4">
        <Text tone="muted">{t('studentImport.intro')}</Text>
        {rights.manage && branchId ? (
          <StudentImport branchId={branchId} />
        ) : (
          <Banner tone="info" message={t('accounts.students.readOnly')} />
        )}
      </View>
    </PageBody>
  );
}
