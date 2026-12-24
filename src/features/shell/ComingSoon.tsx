import { Hammer } from 'lucide-react-native';
import { useTranslation } from 'react-i18next';
import { ScrollView } from 'react-native';

import { EmptyState } from '@/components/ui';

import type { ReactNode } from 'react';

/** Body of a menu page whose screen arrives in a later unit. */
export function ComingSoon({ children }: { children?: ReactNode }) {
  const { t } = useTranslation();
  return (
    <ScrollView contentContainerClassName="w-full max-w-content flex-grow self-center gap-6 p-4 tablet:p-6">
      <EmptyState icon={Hammer} message={t('scaffold.comingSoon')} />
      {children}
    </ScrollView>
  );
}
