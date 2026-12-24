import { Lock, UserPlus } from 'lucide-react-native';
import { useState } from 'react';
import { useTranslation } from 'react-i18next';
import { Pressable, ScrollView, View } from 'react-native';

import { Icon, Skeleton, Text, useToast } from '@/components/ui';
import { cn } from '@/lib/cn';
import { toAppError } from '@/lib/errors';
import type { ChatPerson } from '@/services/chatApi';

import { ChatAvatar, RoleTag } from './ChatAvatar';
import { ChatSearch } from './ChatSearch';
import { ChatSheet } from './ChatSheet';
import { useChatAbilities, useChatPeople, useOpenDirect } from './queries';

/** "New chat": New group, then everyone the person may message (canvas sheet). */
export function NewChatSheet({
  visible,
  onClose,
  onOpenChat,
  onNewGroup,
}: {
  visible: boolean;
  onClose: () => void;
  onOpenChat: (id: string) => void;
  onNewGroup: () => void;
}) {
  const { t } = useTranslation();
  const toast = useToast();
  const [search, setSearch] = useState('');
  const people = useChatPeople(search.trim(), visible);
  const abilities = useChatAbilities();
  const open = useOpenDirect();
  const canGroup = abilities.data?.canCreateGroup ?? false;
  const hint = abilities.data?.groupNeedsApproval
    ? t('chat.newChatSheet.hintApproval')
    : t('chat.newChatSheet.hintAnyone');

  const start = (person: ChatPerson) => {
    if (!person.allowed) {
      toast.show(t('chat.newChatSheet.locked'));
      return;
    }
    open.mutate(person.userId, {
      onSuccess: (id) => {
        onClose();
        onOpenChat(id);
      },
      onError: (error) => toast.show(t(toAppError(error).messageKey), 'error'),
    });
  };

  return (
    <ChatSheet
      visible={visible}
      onClose={onClose}
      title={t('chat.newChatSheet.title')}
      closeLabel={t('chat.confirm.cancel')}
    >
      <ChatSearch
        value={search}
        onChangeText={setSearch}
        placeholder={t('chat.newGroup.searchPeople')}
        clearLabel={t('chat.clearSearch')}
      />
      <ScrollView
        style={{ maxHeight: 420 }}
        className="-mx-5 grow-0"
        contentContainerClassName="pb-2"
      >
        {canGroup ? (
          <Pressable
            accessibilityRole="button"
            onPress={() => {
              onClose();
              onNewGroup();
            }}
            className="min-h-14 flex-row items-center gap-3 px-5 py-3 hover:bg-subtle"
          >
            <View className="h-9 w-9 items-center justify-center rounded-full bg-accent">
              <Icon icon={UserPlus} size={20} tone="onAccent" />
            </View>
            <View className="flex-1">
              <Text variant="bodyStrong">{t('chat.newChatSheet.newGroup')}</Text>
              <Text variant="small" tone="muted">
                {hint}
              </Text>
            </View>
          </Pressable>
        ) : null}
        <Text
          variant="caption"
          tone="muted"
          className="px-5 pb-1 pt-2 font-bold uppercase tracking-wide"
        >
          {t('chat.newChatSheet.startChat')}
        </Text>
        {people.isPending ? (
          <View className="gap-2 px-5">
            <Skeleton className="h-12 w-full" />
            <Skeleton className="h-12 w-full" />
          </View>
        ) : (people.data ?? []).length === 0 ? (
          <Text tone="muted" className="px-5 py-4">
            {t('chat.newChatSheet.noPeople')}
          </Text>
        ) : (
          (people.data ?? []).map((person) => (
            <Pressable
              key={person.userId}
              accessibilityRole="button"
              aria-disabled={!person.allowed}
              onPress={() => start(person)}
              className={cn(
                'min-h-14 flex-row items-center gap-3 border-t border-default px-5 py-3',
                person.allowed ? 'hover:bg-subtle' : 'opacity-50',
              )}
            >
              <ChatAvatar name={person.fullName} role={person.role} fileId={person.avatarFileId} />
              <View className="min-w-0 flex-1">
                <Text variant="bodyStrong" numberOfLines={1}>
                  {person.fullName}
                </Text>
                <Text variant="small" tone="muted" numberOfLines={1}>
                  {person.allowed
                    ? (person.detail ?? t('chat.allBranches'))
                    : t('chat.newChatSheet.locked')}
                </Text>
              </View>
              <RoleTag role={person.role} label={t(`chat.roles.${person.role}`)} />
              {person.allowed ? null : <Icon icon={Lock} size={16} tone="muted" />}
            </Pressable>
          ))
        )}
      </ScrollView>
    </ChatSheet>
  );
}
