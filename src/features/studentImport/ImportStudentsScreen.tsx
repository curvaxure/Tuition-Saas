// Admin → Students → Import from Excel (SaaS unit M1d): the wizard's import
// on a page, for the branch picked at the top. Not in the canvas; drawn in
// its style (canvas Onboard "Import students").
import { router } from 'expo-router';
import { useTranslation } from 'react-i18next';
import { View } from 'react-native';

import { PageBody, SectionHeader } from '@/components/editor';
import { Banner, Button, Text } from '@/components/ui';
import { useAccountRights } from '@/features/accounts/rights';
import { useWorkingBranch } from '@/features/setup/parts';

import { StudentImport } from './StudentImport';

export function ImportStudentsScreen() {
  const { t } = useTranslation();
  const { branchId } = useWorkingBranch();
  const rights = useAccountRights();
  return (
    <PageBody>
      <View className="w-full max-w-wizard gap-4">
        <SectionHeader pageTitle title={t('studentImport.pageTitle')} />
        <Text tone="muted">{t('studentImport.intro')}</Text>
        {rights.manage && branchId ? (
          <StudentImport branchId={branchId} />
        ) : (
          <Banner tone="info" message={t('accounts.students.readOnly')} />
        )}
        <Button
          label={t('accounts.students.title')}
          variant="ghost"
          onPress={() => (router.canGoBack() ? router.back() : router.replace('/staff/students'))}
        />
      </View>
    </PageBody>
  );
}
