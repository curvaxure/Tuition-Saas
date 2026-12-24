import { MessagesSquare } from 'lucide-react-native';
import { useTranslation } from 'react-i18next';

import { EmptyState } from '@/components/ui';

import { ParentFrame } from './ParentFrame';
import { Body } from './parts';

/**
 * The parent's Chat tab (canvas P-Chats). The chat itself is the chat
 * module's (M4, saas-plan); until it is merged this tab says so.
 */
export function ParentChatsScreen() {
  const { t } = useTranslation();
  return (
    <ParentFrame title={t('nav.chat')} sub={() => undefined}>
      {() => (
        <Body>
          <EmptyState icon={MessagesSquare} message={t('parent.chats.soon')} />
        </Body>
      )}
    </ParentFrame>
  );
}
