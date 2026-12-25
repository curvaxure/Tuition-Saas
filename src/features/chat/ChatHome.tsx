import { MessagesSquare } from 'lucide-react-native';
import { router } from 'expo-router';
import { useState } from 'react';
import { useTranslation } from 'react-i18next';
import { View } from 'react-native';

import { Icon, Text } from '@/components/ui';
import { useBreakpoint } from '@/lib/useBreakpoint';

import { ChatListPane } from './ChatListPane';
import { useChatScreenOpen } from './ChatRealtimeBridge';
import { ConversationView } from './ConversationView';
import { useMe } from './useMe';

/**
 * The Chat tab of every role. Phone: the list; a chat opens full screen
 * at /chat/[id]. Tablet and desktop: the list on the left, the open chat
 * on the right.
 */
export function ChatHome() {
  const { t } = useTranslation();
  const me = useMe();
  const wide = useBreakpoint() !== 'phone';
  const [selected, setSelected] = useState<string | null>(null);
  useChatScreenOpen();
  if (!me) return null;

  if (!wide) {
    return <ChatListPane meId={me.id} onOpen={(id) => router.push(`/chat/${id}`)} />;
  }
  return (
    <View className="flex-1 flex-row bg-surface">
      <View className="w-chat-list border-r border-default">
        <ChatListPane meId={me.id} selectedId={selected} onOpen={setSelected} />
      </View>
      <View className="flex-1">
        {selected ? (
          <ConversationView
            key={selected}
            id={selected}
            meId={me.id}
            meName={me.fullName}
            insetTop={false}
            onBack={undefined}
          />
        ) : (
          <View className="flex-1 items-center justify-center gap-3 bg-subtle px-6">
            <View className="h-12 w-12 items-center justify-center rounded-full bg-accent-soft">
              <Icon icon={MessagesSquare} size={24} tone="accent" />
            </View>
            <Text variant="heading">{t('chat.conversation.pick')}</Text>
            <Text tone="muted" className="text-center">
              {t('chat.conversation.pickHint')}
            </Text>
          </View>
        )}
      </View>
    </View>
  );
}
