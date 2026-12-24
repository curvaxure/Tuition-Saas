import { router } from 'expo-router';
import { ChevronDown, Users } from 'lucide-react-native';
import { useState, type ReactNode } from 'react';
import { useTranslation } from 'react-i18next';
import { Pressable, View } from 'react-native';

import { QueryView } from '@/components/editor';
import { EmptyState, Icon, Text } from '@/components/ui';
import { useSession } from '@/features/auth/SessionProvider';
import { firstName } from '@/lib/names';
import { useBreakpoint } from '@/lib/useBreakpoint';
import type { Child } from '@/services/parentApi';

import { ChildSwitchSheet } from './ChildSwitchSheet';
import { BellButton, Body, InitialsAvatar, TopHeader } from './parts';
import { useActiveChild } from './queries';

/**
 * The frame of every parent screen: the canvas top bar on phones (title,
 * the child's name under it, the bell) and the web header (W-P-*: title,
 * a sub line, the child chip that opens the switcher, the bell and the
 * parent's chip). Children render once the child is known.
 */
export function ParentFrame({
  title,
  sub,
  wideSub,
  caption,
  big = false,
  back,
  bell = true,
  children,
}: {
  title: string;
  /** Phone sub line; default the child's full name. */
  sub?: (child: Child | null) => string | undefined;
  /** Web sub line; default the phone one. */
  wideSub?: (child: Child | null) => string | undefined;
  caption?: string;
  big?: boolean;
  back?: string;
  bell?: boolean;
  children: (child: Child, open: () => void) => ReactNode;
}) {
  const { t } = useTranslation();
  const wide = useBreakpoint() !== 'phone';
  const { state } = useSession();
  const me = state.status === 'signedIn' ? state.user.profile.fullName : '';
  const { child, children: all, isPending, isError, refetch } = useActiveChild();
  const [switching, setSwitching] = useState(false);
  const phoneSub = sub ? sub(child) : child?.fullName;
  const webSub = wideSub ? wideSub(child) : phoneSub;
  const open = () => setSwitching(true);

  return (
    <View className="flex-1 bg-base">
      {wide ? (
        <View className="flex-row items-center gap-2 px-8 pb-2 pt-6">
          <View className="min-w-0 flex-1">
            <Text
              accessibilityRole="header"
              className="font-bold text-primary"
              style={{ fontSize: 24, lineHeight: 30 }}
              numberOfLines={1}
            >
              {title}
            </Text>
            {webSub ? (
              <Text variant="small" tone="muted" className="mt-0.5" numberOfLines={1}>
                {webSub}
              </Text>
            ) : null}
          </View>
          {child ? (
            <Chip
              name={child.fullName}
              label={firstName(child.fullName)}
              chevron
              onPress={open}
              a11y={t('parent.home.switchA11y', { name: child.fullName })}
            />
          ) : null}
          <BellButton />
          <Chip
            name={me}
            label={firstName(me)}
            onPress={() => router.push('/parent/me')}
            a11y={t('nav.me')}
          />
        </View>
      ) : (
        <TopHeader
          title={title}
          sub={phoneSub}
          caption={caption}
          big={big}
          back={back}
          bell={bell}
        />
      )}
      <QueryView pending={isPending} error={isError} onRetry={refetch}>
        {child ? (
          children(child, open)
        ) : (
          <Body>
            <EmptyState icon={Users} message={t('parent.noChildren')} />
          </Body>
        )}
      </QueryView>
      <ChildSwitchSheet
        visible={switching}
        onClose={() => setSwitching(false)}
        kids={all}
        activeId={child?.studentId ?? null}
      />
    </View>
  );
}

function Chip({
  name,
  label,
  chevron = false,
  onPress,
  a11y,
}: {
  name: string;
  label: string;
  chevron?: boolean;
  onPress: () => void;
  a11y: string;
}) {
  return (
    <Pressable
      accessibilityRole="button"
      accessibilityLabel={a11y}
      onPress={onPress}
      className="min-h-12 flex-row items-center gap-2 rounded-full border border-default py-1 pl-1 pr-3 hover:bg-subtle"
    >
      <InitialsAvatar name={name} size="sm" />
      <Text variant="small" className="font-bold">
        {label}
      </Text>
      {chevron ? <Icon icon={ChevronDown} size={16} /> : null}
    </Pressable>
  );
}
