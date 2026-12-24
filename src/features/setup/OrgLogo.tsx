import { useTranslation } from 'react-i18next';

import { Card, Text } from '@/components/ui';
import { QueryView } from '@/components/editor';

import { LogoField } from './LogoField';
import { useOrgLogo, useSetOrgLogo } from './queries';

/**
 * The organisation logo (SuperAdmin): printed on every receipt, unless a
 * branch has its own logo.
 */
export function OrgLogo() {
  const { t } = useTranslation();
  const logo = useOrgLogo();
  const setLogo = useSetOrgLogo();

  return (
    <Card className="gap-2">
      <Text variant="heading">{t('setup.orgLogo.title')}</Text>
      <QueryView pending={logo.isPending} error={logo.isError} onRetry={() => void logo.refetch()}>
        <LogoField
          fileId={logo.data ?? null}
          alt={t('setup.orgLogo.alt')}
          target={{ area: 'org_logo', branchId: null }}
          onSet={(fileId) => setLogo.mutateAsync(fileId)}
          saving={setLogo.isPending}
          emptyText={t('setup.orgLogo.none')}
          hint={t('setup.orgLogo.hint')}
        />
      </QueryView>
    </Card>
  );
}
