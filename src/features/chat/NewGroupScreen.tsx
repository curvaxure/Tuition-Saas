import { Check, ChevronLeft, Clock, Lock, ShieldCheck, Users } from 'lucide-react-native';
import { router } from 'expo-router';
import { useMemo, useState } from 'react';
import { useTranslation } from 'react-i18next';
import { Pressable, ScrollView, TextInput, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import { cleanText } from '@/lib/text';
import { Button, Icon, Skeleton, Text, useToast } from '@/components/ui';
import { cn } from '@/lib/cn';
import { toAppError } from '@/lib/errors';
import { useTheme } from '@/theme/ThemeProvider';
import type { ChatPerson, ChatRole } from '@/services/chatApi';
import type { Role } from '@/services/api';

import { ChatAvatar, RoleTag } from './ChatAvatar';
import { ChatSearch } from './ChatSearch';
import { firstName } from './format';
import {
  useAddMembers,
  useChatAbilities,
  useChatPeople,
  useCreateGroup,
  useMembers,
} from './queries';

const ROLE_ORDER: ChatRole[] = ['super_admin', 'admin', 'teacher', 'student', 'parent'];

/**
 * New group (canvas "NEW GROUP": pick members, then name it) or, with
 * `addTo`, adding members to an existing group (pick only).
 */
export function NewGroupScreen({
  meRole,
  meName,
  addTo,
  homeHref,
}: {
  meRole: Role;
  meName: string;
  addTo?: string;
  homeHref: string;
}) {
  const { t } = useTranslation();
  const { colors } = useTheme();
  const insets = useSafeAreaInsets();
  const toast = useToast();
  const [search, setSearch] = useState('');
  const [step, setStep] = useState<'pick' | 'name'>('pick');
  const [selected, setSelected] = useState<ChatPerson[]>([]);
  const [name, setName] = useState('');
  const people = useChatPeople(search.trim());
  const abilities = useChatAbilities();
  const existing = useMembers(addTo ?? '', addTo !== undefined);
  const create = useCreateGroup();
  const add = useAddMembers();
  const needsApproval = abilities.data?.groupNeedsApproval ?? false;
  const student = meRole === 'student';

  const inGroup = useMemo(
    () => new Set((existing.data ?? []).map((m) => m.userId)),
    [existing.data],
  );
  const groups = useMemo(
    () =>
      ROLE_ORDER.map((role) => ({
        role,
        people: (people.data ?? []).filter((p) => p.role === role && !inGroup.has(p.userId)),
      })).filter((g) => g.people.length > 0),
    [people.data, inGroup],
  );
  const isOn = (id: string) => selected.some((p) => p.userId === id);
  const toggle = (person: ChatPerson) => {
    if (!person.allowed) {
      toast.show(t('chat.newGroup.locked'));
      return;
    }
    setSelected((list) =>
      isOn(person.userId) ? list.filter((p) => p.userId !== person.userId) : [...list, person],
    );
  };
  const count = selected.length;
  const selCount =
    count === 0 ? t('chat.newGroup.addMembers') : t('chat.newGroup.selected', { count });
  const failed = (error: unknown) => toast.show(t(toAppError(error).messageKey), 'error');
  const back = () => {
    if (step === 'name') setStep('pick');
    else if (router.canGoBack()) router.back();
    else router.replace((addTo ? `/chat/${addTo}/info` : homeHref) as never);
  };

  const finish = () => {
    const ids = selected.map((p) => p.userId);
    if (addTo) {
      add.mutate(
        { id: addTo, members: ids },
        {
          onSuccess: () => {
            toast.show(t('chat.info.addedToast', { count: ids.length }));
            router.back();
          },
          onError: failed,
        },
      );
      return;
    }
    create.mutate(
      { name: cleanText(name), members: ids },
      {
        onSuccess: (group) => {
          if (group.status === 'active') {
            toast.show(t('chat.newGroup.createdToast'));
            router.replace(`/chat/${group.id}`);
          } else {
            toast.show(t('chat.newGroup.sentToast'));
            router.replace(homeHref as never);
          }
        },
        onError: failed,
      },
    );
  };

  const permTitle = student ? t('chat.newGroup.permStudent') : t('chat.newGroup.permAnyone');
  const permText = student
    ? t('chat.newGroup.textStudent')
    : meRole === 'teacher'
      ? t('chat.newGroup.textTeacher')
      : meRole === 'admin'
        ? t('chat.newGroup.textAdmin')
        : t('chat.newGroup.textHead');

  return (
    <View className="flex-1 bg-base">
      <View
        style={{ paddingTop: insets.top + 8 }}
        className="flex-row items-center gap-1 px-2 pb-2"
      >
        <Pressable
          accessibilityRole="button"
          accessibilityLabel={
            step === 'name' ? t('chat.newGroup.backToMembers') : t('chat.conversation.back')
          }
          onPress={back}
          className="h-12 w-10 items-center justify-center"
        >
          <Icon icon={ChevronLeft} size={24} />
        </Pressable>
        <View className="min-w-0 flex-1">
          <Text variant="title" className="font-bold" accessibilityRole="header">
            {addTo
              ? t('chat.newGroup.addTitle')
              : step === 'name'
                ? t('chat.newGroup.nameTitle')
                : t('chat.newGroup.title')}
          </Text>
          <Text variant="small" tone="muted" className="font-medium">
            {selCount}
          </Text>
        </View>
      </View>

      {step === 'pick' ? (
        <ScrollView contentContainerClassName="w-full max-w-reading self-center gap-3 px-4 pb-32">
          {addTo ? null : (
            <View className="flex-row items-start gap-3 rounded-card bg-accent-soft px-3.5 py-3">
              <View className="h-9 w-9 items-center justify-center rounded-lg bg-surface">
                <Icon icon={ShieldCheck} size={16} tone="accent" />
              </View>
              <View className="min-w-0 flex-1">
                <Text variant="small" className="font-bold">
                  {permTitle}
                </Text>
                <Text variant="small" tone="secondary">
                  {permText}
                </Text>
              </View>
            </View>
          )}
          <ChatSearch
            value={search}
            onChangeText={setSearch}
            placeholder={t('chat.newGroup.searchPeople')}
            clearLabel={t('chat.clearSearch')}
          />
          {count > 0 ? (
            <ScrollView
              horizontal
              showsHorizontalScrollIndicator={false}
              contentContainerClassName="gap-2 py-0.5"
            >
              {selected.map((p) => (
                <Pressable
                  key={p.userId}
                  accessibilityRole="button"
                  accessibilityLabel={t('chat.newGroup.remove', { name: p.fullName })}
                  onPress={() => toggle(p)}
                  className="w-14 items-center gap-1"
                >
                  <ChatAvatar name={p.fullName} role={p.role} fileId={p.avatarFileId} />
                  <Text variant="caption" className="text-center font-semibold" numberOfLines={1}>
                    {firstName(p.fullName)}
                  </Text>
                </Pressable>
              ))}
            </ScrollView>
          ) : null}
          {people.isPending ? (
            <Skeleton className="h-24 w-full" />
          ) : (
            groups.map((g) => (
              <View key={g.role} className="gap-2">
                <Text
                  variant="caption"
                  tone="muted"
                  className="px-0.5 pt-2.5 font-bold uppercase tracking-wide"
                >
                  {t(`chat.rolesPlural.${g.role}`)}
                </Text>
                <View className="rounded-card border border-default bg-surface">
                  {g.people.map((p, i) => {
                    const on = isOn(p.userId);
                    return (
                      <Pressable
                        key={p.userId}
                        accessibilityRole="checkbox"
                        aria-checked={on}
                        aria-disabled={!p.allowed}
                        onPress={() => toggle(p)}
                        className={cn(
                          'min-h-14 flex-row items-center gap-3 px-4 py-3',
                          i > 0 && 'border-t border-default',
                          p.allowed ? 'hover:bg-subtle' : 'opacity-55',
                        )}
                      >
                        <ChatAvatar name={p.fullName} role={p.role} fileId={p.avatarFileId} />
                        <View className="min-w-0 flex-1">
                          <Text variant="bodyStrong" numberOfLines={1}>
                            {p.fullName}
                          </Text>
                          <Text variant="small" tone="muted" numberOfLines={1}>
                            {p.allowed
                              ? (p.detail ?? t('chat.allBranches'))
                              : t('chat.newGroup.locked')}
                          </Text>
                        </View>
                        {p.allowed ? (
                          <View
                            className={cn(
                              'h-6 w-6 items-center justify-center rounded-md border-2',
                              on ? 'border-ink bg-accent' : 'border-strong bg-surface',
                            )}
                          >
                            {on ? (
                              <Check size={14} strokeWidth={3} color={colors['--text-on-accent']} />
                            ) : null}
                          </View>
                        ) : (
                          <Icon icon={Lock} size={16} tone="muted" />
                        )}
                      </Pressable>
                    );
                  })}
                </View>
              </View>
            ))
          )}
        </ScrollView>
      ) : (
        <ScrollView contentContainerClassName="w-full max-w-reading self-center gap-4 px-4 pb-32">
          <View className="gap-1.5">
            <Text variant="small" className="font-semibold">
              {t('chat.newGroup.nameLabel')}
            </Text>
            <View className="h-13 flex-row items-center gap-2 rounded-xl border border-strong bg-surface px-3.5">
              <Icon icon={Users} size={16} tone="muted" />
              <TextInput
                value={name}
                onChangeText={setName}
                maxLength={60}
                placeholder={t('chat.newGroup.namePlaceholder')}
                placeholderTextColor={colors['--text-muted']}
                accessibilityLabel={t('chat.newGroup.nameLabel')}
                className="flex-1 font-sans text-body text-primary outline-none"
              />
            </View>
          </View>
          <Text variant="caption" tone="muted" className="px-0.5 font-bold uppercase tracking-wide">
            {t('chat.newGroup.members')}
          </Text>
          <View className="rounded-card border border-default bg-surface">
            <View className="min-h-14 flex-row items-center gap-3 px-4 py-3">
              <ChatAvatar name={meName} role={meRole} />
              <View className="flex-1">
                <Text variant="bodyStrong">{t('chat.you')}</Text>
                <Text variant="small" tone="muted">
                  {t('chat.newGroup.youAdmin')}
                </Text>
              </View>
            </View>
            {selected.map((p) => (
              <View
                key={p.userId}
                className="min-h-14 flex-row items-center gap-3 border-t border-default px-4 py-3"
              >
                <ChatAvatar name={p.fullName} role={p.role} fileId={p.avatarFileId} />
                <View className="min-w-0 flex-1">
                  <Text variant="bodyStrong" numberOfLines={1}>
                    {p.fullName}
                  </Text>
                  <RoleTag role={p.role} label={t(`chat.roles.${p.role}`)} />
                </View>
              </View>
            ))}
          </View>
          {needsApproval ? (
            <View className="flex-row items-start gap-3 rounded-card bg-warning-soft px-4 py-4">
              <Icon icon={Clock} size={20} tone="warning" />
              <View className="min-w-0 flex-1">
                <Text variant="small" className="font-bold">
                  {t('chat.newGroup.approvalTitle')}
                </Text>
                <Text variant="small" tone="secondary">
                  {t('chat.newGroup.approvalText')}
                </Text>
              </View>
            </View>
          ) : null}
        </ScrollView>
      )}

      <View
        style={{ paddingBottom: Math.max(insets.bottom, 16) }}
        className="absolute bottom-0 left-0 right-0 border-t border-default bg-surface px-4 pt-3"
      >
        <View className="w-full max-w-reading self-center">
          {step === 'pick' ? (
            <Button
              fullWidth
              size="lg"
              disabled={count === 0}
              loading={add.isPending}
              label={addTo ? t('chat.newGroup.addButton') : t('chat.newGroup.next')}
              onPress={() => (addTo ? finish() : setStep('name'))}
            />
          ) : (
            <Button
              fullWidth
              size="lg"
              disabled={!cleanText(name)}
              loading={create.isPending}
              label={needsApproval ? t('chat.newGroup.sendForApproval') : t('chat.newGroup.create')}
              onPress={finish}
            />
          )}
        </View>
      </View>
    </View>
  );
}
