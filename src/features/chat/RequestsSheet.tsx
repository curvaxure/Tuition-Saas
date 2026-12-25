import type { TFunction } from 'i18next';
import { CircleCheck, CircleX } from 'lucide-react-native';
import { useTranslation } from 'react-i18next';
import { ScrollView, View } from 'react-native';

import { Button, Card, Icon, Text, useToast } from '@/components/ui';
import { toAppError } from '@/lib/errors';
import type { ChatRole, GroupRequest } from '@/services/chatApi';

import { ChatAvatar } from './ChatAvatar';
import { ChatSheet } from './ChatSheet';
import { firstName, timeLabel } from './format';
import { useDecideGroup } from './queries';

const ROLE_ORDER: ChatRole[] = ['super_admin', 'admin', 'teacher', 'student', 'parent'];

/** "4 members: 1 Teacher, 3 Students". */
export function requestSummary(r: GroupRequest, t: TFunction): string {
  const counts = new Map<ChatRole, number>();
  r.members.forEach((m) => counts.set(m.role, (counts.get(m.role) ?? 0) + 1));
  const parts = ROLE_ORDER.filter((role) => counts.has(role)).map((role) => {
    const n = counts.get(role) ?? 0;
    return `${n} ${n === 1 ? t(`chat.roles.${role}`) : t(`chat.rolesPlural.${role}`)}`;
  });
  return t('chat.requests.summary', { count: r.memberCount, parts: parts.join(', ') });
}

/** Admins and the Centre head approve or reject teachers' groups (canvas sheet). */
export function RequestsSheet({
  visible,
  onClose,
  requests,
}: {
  visible: boolean;
  onClose: () => void;
  requests: readonly GroupRequest[];
}) {
  const { t } = useTranslation();
  const toast = useToast();
  const decide = useDecideGroup();
  const pending = requests.filter((r) => r.status === 'pending' && r.canDecide);
  const decided = requests.filter((r) => r.status !== 'pending' && !r.mine);

  const act = (r: GroupRequest, approve: boolean) =>
    decide.mutate(
      { id: r.id, approve },
      {
        onSuccess: () =>
          toast.show(
            approve
              ? t('chat.requests.approvedToast', { name: r.creatorName })
              : t('chat.requests.rejectedToast', { name: firstName(r.creatorName) }),
            'success',
          ),
        onError: (error) => toast.show(t(toAppError(error).messageKey), 'error'),
      },
    );

  return (
    <ChatSheet
      visible={visible}
      onClose={onClose}
      title={t('chat.requests.title')}
      subtitle={t('chat.requests.subtitle')}
      closeLabel={t('chat.confirm.cancel')}
    >
      <ScrollView
        style={{ maxHeight: 560 }}
        className="-mx-5 grow-0"
        contentContainerClassName="gap-3 px-5 pb-2"
      >
        {pending.map((r) => (
          <Card key={r.id} className="gap-2.5">
            <View className="flex-row items-start gap-3">
              <ChatAvatar name={r.creatorName} role="teacher" />
              <View className="min-w-0 flex-1">
                <Text variant="heading">{r.name}</Text>
                <Text variant="small" tone="muted">
                  {t('chat.requests.byLine', {
                    name: r.creatorName,
                    at: timeLabel(r.createdAt, t),
                  })}
                </Text>
              </View>
            </View>
            <Text variant="small" tone="secondary">
              {requestSummary(r, t)}
            </Text>
            <Text variant="caption" tone="muted">
              {r.members.map((m) => m.name).join(', ')}
            </Text>
            <View className="flex-row gap-2">
              <Button
                variant="outline"
                label={t('chat.requests.reject')}
                className="flex-1"
                onPress={() => act(r, false)}
              />
              <Button
                label={t('chat.requests.approve')}
                className="flex-1"
                onPress={() => act(r, true)}
              />
            </View>
          </Card>
        ))}
        {pending.length === 0 ? (
          <View className="items-center gap-2.5 px-6 py-5">
            <View className="flex-row items-center gap-1.5">
              <Icon icon={CircleCheck} size={16} tone="success" />
              <Text variant="small" tone="success" className="font-semibold">
                {t('chat.requests.allCaught')}
              </Text>
            </View>
            <Text tone="muted">{t('chat.requests.noneWaiting')}</Text>
          </View>
        ) : null}
        {decided.length > 0 ? (
          <View className="gap-2">
            <Text variant="caption" tone="muted" className="font-bold uppercase tracking-wide">
              {t('chat.requests.decided')}
            </Text>
            <Card padded={false}>
              {decided.map((r, i) => (
                <View
                  key={r.id}
                  className={
                    i === 0
                      ? 'min-h-14 flex-row items-center gap-3 px-4 py-3'
                      : 'min-h-14 flex-row items-center gap-3 border-t border-default px-4 py-3'
                  }
                >
                  <View className="flex-1">
                    <Text variant="bodyStrong">{r.name}</Text>
                    <Text variant="small" tone="muted">
                      {`${r.creatorName} · ${t('chat.roles.teacher')}`}
                    </Text>
                  </View>
                  <View className="flex-row items-center gap-1">
                    <Icon
                      icon={r.status === 'active' ? CircleCheck : CircleX}
                      size={16}
                      tone={r.status === 'active' ? 'success' : 'error'}
                    />
                    <Text
                      variant="small"
                      tone={r.status === 'active' ? 'success' : 'error'}
                      className="font-semibold"
                    >
                      {r.status === 'active'
                        ? t('chat.requests.approved')
                        : t('chat.requests.rejected')}
                    </Text>
                  </View>
                </View>
              ))}
            </Card>
          </View>
        ) : null}
      </ScrollView>
    </ChatSheet>
  );
}
