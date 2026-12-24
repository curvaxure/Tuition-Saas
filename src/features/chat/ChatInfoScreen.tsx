import {
  Ban,
  ChevronLeft,
  ChevronRight,
  CircleMinus,
  Download,
  Flag,
  ImageIcon,
  LogOut,
  Pencil,
  Pin,
  Star,
  BellOff,
  Trash2,
  UserPlus,
  type LucideIcon,
} from 'lucide-react-native';
import { router } from 'expo-router';
import { useState } from 'react';
import { useTranslation } from 'react-i18next';
import { Pressable, ScrollView, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import { Button, ErrorState, Icon, Skeleton, Text, TextField, useToast } from '@/components/ui';
import { cn } from '@/lib/cn';
import { toAppError } from '@/lib/errors';
import type { ChatMember } from '@/services/chatApi';

import { ChatAvatar, RoleTag } from './ChatAvatar';
import { ChatSheet } from './ChatSheet';
import { ConfirmSheet } from './ConfirmSheet';
import { firstName } from './format';
import { InfoToggle } from './InfoToggle';
import { MediaThumb } from './MediaThumb';
import {
  useChatMedia,
  useCommonGroups,
  useConversation,
  useMembers,
  useRemoveMember,
  useRenameGroup,
} from './queries';
import { useChatActions, type DangerKey } from './useChatActions';

const DANGER_ICONS: Record<DangerKey, LucideIcon> = {
  export: Download,
  clear: CircleMinus,
  block: Ban,
  unblock: Ban,
  exit: LogOut,
  report: Flag,
  delete: Trash2,
};

/** Group info or contact info (canvas "INFO"). */
export function ChatInfoScreen({
  id,
  meId,
  homeHref,
}: {
  id: string;
  meId: string;
  homeHref: string;
}) {
  const { t } = useTranslation();
  const insets = useSafeAreaInsets();
  const toast = useToast();
  const conversation = useConversation(id);
  const c = conversation.data;
  const group = c?.kind === 'group';
  const members = useMembers(id, group);
  const common = useCommonGroups(id, c !== undefined && !group);
  const media = useChatMedia(id);
  const actions = useChatActions(c, meId, () => router.replace(homeHref as never));
  const rename = useRenameGroup();
  const remove = useRemoveMember();
  const [renaming, setRenaming] = useState<string | null>(null);
  const [removing, setRemoving] = useState<ChatMember | null>(null);

  const back = () => (router.canGoBack() ? router.back() : router.replace(`/chat/${id}`));

  if (conversation.isError) {
    return (
      <ErrorState
        message={t(toAppError(conversation.error).messageKey)}
        onRetry={() => void conversation.refetch()}
      />
    );
  }

  const items = media.data ?? [];
  const photos = items.filter((m) => m.kind === 'image');
  const links = items.filter((m) => m.kind === 'link').length;
  const docs = items.filter((m) => m.kind === 'file').length;
  const total = photos.length + links + docs;
  const failed = (error: unknown) => toast.show(t(toAppError(error).messageKey), 'error');

  return (
    <View className="flex-1 bg-base">
      <View
        style={{ paddingTop: insets.top + 8 }}
        className="flex-row items-center gap-1 bg-base px-2 pb-2"
      >
        <Pressable
          accessibilityRole="button"
          accessibilityLabel={t('chat.info.back')}
          onPress={back}
          className="h-12 w-10 items-center justify-center"
        >
          <Icon icon={ChevronLeft} size={24} />
        </Pressable>
        <Text variant="title" className="font-bold" accessibilityRole="header">
          {group ? t('chat.info.groupTitle') : t('chat.info.contactTitle')}
        </Text>
      </View>
      {!c ? (
        <View className="gap-3 p-4">
          <Skeleton className="h-24 w-24 self-center" />
          <Skeleton className="h-14 w-full" />
        </View>
      ) : (
        <ScrollView contentContainerClassName="w-full max-w-reading self-center gap-3.5 px-4 pb-10">
          <View className="items-center gap-0.5 py-2">
            <View className="mb-2">
              <ChatAvatar
                name={c.title}
                role={c.otherRole}
                fileId={c.otherAvatarFileId}
                group={group}
                size="xl"
              />
            </View>
            <Text variant="title" className="text-center">
              {c.title}
            </Text>
            <Text variant="small" tone="muted" className="text-center">
              {group
                ? t('chat.info.groupHero', {
                    count: c.memberCount,
                    name: c.createdBy === meId ? t('chat.info.createdByYou') : c.createdByName,
                  })
                : (c.otherDetail ?? t('chat.allBranches'))}
            </Text>
            {group ? null : (
              <View className="mt-1">
                <RoleTag
                  role={c.otherRole}
                  label={c.otherRole ? t(`chat.roles.${c.otherRole}`) : ''}
                />
              </View>
            )}
          </View>

          <Pressable
            accessibilityRole="button"
            onPress={() => router.push(`/chat/${id}/media`)}
            className="rounded-card border border-default bg-surface hover:bg-subtle"
          >
            <View className="min-h-14 flex-row items-center gap-3 px-4 py-3">
              <IconTile icon={ImageIcon} tint="bg-accent-soft" tone="accent" />
              <View className="flex-1">
                <Text variant="bodyStrong">{t('chat.info.media')}</Text>
                <Text variant="small" tone="muted">
                  {total
                    ? t('chat.info.mediaSummary', { photos: photos.length, links, docs })
                    : t('chat.info.nothingShared')}
                </Text>
              </View>
              <Icon icon={ChevronRight} size={20} />
            </View>
            {photos.length ? (
              <View className="flex-row gap-1.5 px-4 pb-3.5">
                {photos.slice(0, 4).map((m, i) => (
                  <MediaThumb key={m.id} message={m} index={i} small />
                ))}
              </View>
            ) : null}
          </Pressable>

          <View className="rounded-card border border-default bg-surface">
            <InfoToggle
              icon={Star}
              tint="bg-accent-soft"
              tone="accent"
              label={t('chat.info.favourite')}
              hint={t('chat.info.favouriteHint')}
              value={c.isFavourite}
              onChange={() => actions.toggle('favourite')}
              first
            />
            <InfoToggle
              icon={Pin}
              label={t('chat.info.pin')}
              hint={t('chat.info.pinHint')}
              value={c.isPinned}
              onChange={() => actions.toggle('pinned')}
            />
            <InfoToggle
              icon={BellOff}
              label={t('chat.info.mute')}
              hint={t('chat.info.muteHint')}
              value={c.isMuted}
              onChange={() => actions.toggle('muted')}
            />
          </View>

          {group ? (
            <>
              <View className="pt-2.5 flex-row items-end justify-between px-0.5">
                <Text variant="caption" tone="muted" className="font-bold uppercase tracking-wide">
                  {t('chat.info.members', { count: c.memberCount })}
                </Text>
                <Text variant="caption" tone="muted">
                  {t('chat.info.adminsCanEdit')}
                </Text>
              </View>
              <View className="rounded-card border border-default bg-surface">
                {c.isAdmin && !c.hasLeft ? (
                  <>
                    <ActionRow
                      icon={UserPlus}
                      label={t('chat.info.addMembers')}
                      onPress={() => router.push(`/chat/${id}/add`)}
                      first
                    />
                    <ActionRow
                      icon={Pencil}
                      label={t('chat.info.rename')}
                      onPress={() => setRenaming(c.title)}
                    />
                  </>
                ) : null}
                {(members.data ?? []).map((m, i) => (
                  <Pressable
                    key={m.userId}
                    accessibilityRole={c.isAdmin && !m.isMe ? 'button' : undefined}
                    accessibilityHint={
                      c.isAdmin && !m.isMe ? t('chat.info.remove', { name: m.fullName }) : undefined
                    }
                    disabled={!c.isAdmin || m.isMe || c.hasLeft}
                    onPress={() => setRemoving(m)}
                    className={cn(
                      'min-h-14 flex-row items-center gap-3 px-4 py-3',
                      (i > 0 || c.isAdmin) && 'border-t border-default',
                    )}
                  >
                    <ChatAvatar name={m.fullName} role={m.role} fileId={m.avatarFileId} />
                    <View className="min-w-0 flex-1">
                      <Text variant="bodyStrong" numberOfLines={1}>
                        {m.isMe ? t('chat.you') : m.fullName}
                      </Text>
                      <RoleTag role={m.role} label={t(`chat.roles.${m.role}`)} />
                    </View>
                    {m.isAdmin ? (
                      <Text
                        variant="caption"
                        className="rounded-md bg-accent-soft px-2 py-0.5 font-bold text-accent"
                      >
                        {t('chat.info.groupAdmin')}
                      </Text>
                    ) : null}
                  </Pressable>
                ))}
              </View>
            </>
          ) : (
            <>
              <Text
                variant="caption"
                tone="muted"
                className="pt-2.5 px-0.5 font-bold uppercase tracking-wide"
              >
                {t('chat.info.common', { count: common.data?.length ?? 0 })}
              </Text>
              <View className="rounded-card border border-default bg-surface">
                {(common.data ?? []).length === 0 ? (
                  <Text tone="muted" className="min-h-14 px-4 py-4">
                    {t('chat.info.noCommon')}
                  </Text>
                ) : (
                  (common.data ?? []).map((g, i) => (
                    <Pressable
                      key={g.id}
                      accessibilityRole="button"
                      onPress={() => router.replace(`/chat/${g.id}`)}
                      className={cn(
                        'min-h-14 flex-row items-center gap-3 px-4 py-3 hover:bg-subtle',
                        i > 0 && 'border-t border-default',
                      )}
                    >
                      <ChatAvatar name={g.name} group size="md" />
                      <View className="flex-1">
                        <Text variant="bodyStrong">{g.name}</Text>
                        <Text variant="small" tone="muted">
                          {t('chat.info.commonMembers', { count: g.memberCount })}
                        </Text>
                      </View>
                    </Pressable>
                  ))
                )}
              </View>
            </>
          )}

          <View className="rounded-card border border-default bg-surface">
            {actions.danger.map((d, i) => (
              <Pressable
                key={d.key}
                accessibilityRole="button"
                onPress={() => actions.run(d.key)}
                className={cn(
                  'min-h-14 flex-row items-center gap-3 px-4 py-3 hover:bg-subtle',
                  i > 0 && 'border-t border-default',
                )}
              >
                <Icon
                  icon={DANGER_ICONS[d.key]}
                  size={20}
                  tone={d.key === 'export' ? 'primary' : 'error'}
                />
                <Text className={d.key === 'export' ? undefined : 'text-error'}>{d.label}</Text>
              </Pressable>
            ))}
          </View>
        </ScrollView>
      )}

      <ConfirmSheet {...actions.confirm} />
      <ConfirmSheet
        content={
          removing
            ? {
                title: t('chat.info.removeTitle', { name: removing.fullName }),
                body: t('chat.info.removeBody', { name: firstName(removing.fullName) }),
                button: t('chat.info.removeButton'),
                danger: true,
              }
            : null
        }
        busy={remove.isPending}
        onClose={() => setRemoving(null)}
        onConfirm={() =>
          removing &&
          remove.mutate(
            { id, userId: removing.userId },
            {
              onSuccess: () => {
                toast.show(t('chat.info.removedToast', { name: removing.fullName }));
                setRemoving(null);
              },
              onError: failed,
            },
          )
        }
      />
      <ChatSheet
        visible={renaming !== null}
        onClose={() => setRenaming(null)}
        title={t('chat.info.rename')}
        closeLabel={t('chat.confirm.cancel')}
      >
        <TextField
          label={t('chat.info.renameLabel')}
          value={renaming ?? ''}
          onChangeText={setRenaming}
          maxLength={60}
        />
        <Button
          label={t('chat.info.renameSave')}
          fullWidth
          loading={rename.isPending}
          disabled={!renaming?.trim()}
          onPress={() =>
            renaming &&
            rename.mutate(
              { id, name: renaming.trim() },
              {
                onSuccess: () => {
                  toast.show(t('chat.info.renamedToast'));
                  setRenaming(null);
                },
                onError: failed,
              },
            )
          }
        />
      </ChatSheet>
    </View>
  );
}

function IconTile({
  icon,
  tint = 'bg-subtle',
  tone = 'secondary',
}: {
  icon: LucideIcon;
  tint?: string;
  tone?: 'accent' | 'secondary';
}) {
  return (
    <View className={cn('h-9 w-9 items-center justify-center rounded-lg', tint)}>
      <Icon icon={icon} size={20} tone={tone} />
    </View>
  );
}

function ActionRow({
  icon,
  label,
  onPress,
  first = false,
}: {
  icon: LucideIcon;
  label: string;
  onPress: () => void;
  first?: boolean;
}) {
  return (
    <Pressable
      accessibilityRole="button"
      onPress={onPress}
      className={cn(
        'min-h-14 flex-row items-center gap-3 px-4 py-3 hover:bg-subtle',
        !first && 'border-t border-default',
      )}
    >
      <IconTile icon={icon} tint="bg-accent-soft" tone="accent" />
      <Text variant="bodyStrong">{label}</Text>
    </Pressable>
  );
}
