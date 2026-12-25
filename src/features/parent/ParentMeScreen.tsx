import { router } from 'expo-router';
import {
  CalendarDays,
  ChevronRight,
  KeyRound,
  LogOut,
  Settings,
  ShieldCheck,
  UserPlus,
  UserRound,
  Users,
} from 'lucide-react-native';
import { useState } from 'react';
import type { TFunction } from 'i18next';
import { useTranslation } from 'react-i18next';
import { Pressable, View } from 'react-native';

import { Button, Icon, StatusLabel, Text, useToast } from '@/components/ui';
import { useSession } from '@/features/auth/SessionProvider';
import { useMyDetails } from '@/features/profile/queries';
import { cn } from '@/lib/cn';
import { toAppError } from '@/lib/errors';
import { firstName } from '@/lib/names';
import { useBreakpoint } from '@/lib/useBreakpoint';
import type { Child } from '@/services/parentApi';
import { useParentChild } from '@/stores/parentChild';

import { childLine, ChildSwitchSheet } from './ChildSwitchSheet';
import { DataBody } from './ParentDataScreen';
import { ParentFrame } from './ParentFrame';
import { LeaveList } from './ParentLeaveScreens';
import { Body, IconTile, InitialsAvatar, Panel, Row } from './parts';
import { usePinOnThisPhone } from './pin/usePin';
import { useActiveChild } from './queries';

/** Me (canvas P-Me, W-P-Me): the parent, their children, leave, consent, settings, sign out. */
export function ParentMeScreen() {
  const { t } = useTranslation();
  const wide = useBreakpoint() !== 'phone';
  const { state } = useSession();
  const me = state.status === 'signedIn' ? state.user.profile.fullName : '';
  return (
    <ParentFrame
      title={t('nav.me')}
      sub={() => undefined}
      wideSub={() => t('parent.me.sub', { name: me })}
    >
      {(child, open) =>
        wide ? <WideMe child={child} /> : <PhoneMe child={child} openSwitch={open} />
      }
    </ParentFrame>
  );
}

/** "Aarav", "Aarav and Diya", "Aarav, Diya and Kabir". */
function joinNames(t: TFunction, names: string[]): string {
  if (names.length < 2) return names.join('');
  return t('parent.me.listAnd', {
    list: names.slice(0, -1).join(', '),
    last: names[names.length - 1],
  });
}

function ProfileCard() {
  const { t } = useTranslation();
  const { state } = useSession();
  const details = useMyDetails();
  const { children } = useActiveChild();
  const me = state.status === 'signedIn' ? state.user.profile.fullName : '';
  const phone = details.data?.contactPhone;
  const wide = useBreakpoint() !== 'phone';
  return (
    <Panel className="items-center px-4 py-5">
      <InitialsAvatar name={me} size="lg" />
      <Text accessibilityRole="header" className="font-semibold text-title">
        {me}
      </Text>
      <Text variant="small" tone="muted" className="text-center">
        {wide
          ? t('parent.me.parentOf', {
              names: joinNames(
                t,
                children.map((c) => firstName(c.fullName)),
              ),
            })
          : phone
            ? t('parent.me.roleWithPhone', { phone })
            : t('profile.roles.parent')}
      </Text>
    </Panel>
  );
}

function PhoneMe({ child, openSwitch }: { child: Child; openSwitch: () => void }) {
  const { t } = useTranslation();
  const toast = useToast();
  const { state, signOut } = useSession();
  const { children } = useActiveChild();
  const pin = usePinOnThisPhone();
  const me = state.status === 'signedIn' ? state.user.profile.fullName : '';
  const name = firstName(child.fullName);
  return (
    <Body>
      <ProfileCard />
      <Panel flat>
        <Row
          first
          left={<IconTile icon={Users} tone="g" />}
          title={t('parent.me.children')}
          sub={children
            .map((c) => [firstName(c.fullName), c.className].filter(Boolean).join(' · '))
            .join(', ')}
          right={<Icon icon={ChevronRight} size={20} tone="muted" />}
          onPress={openSwitch}
        />
        <Row
          left={<IconTile icon={CalendarDays} tone="b" />}
          title={t('parent.leave.title')}
          sub={t('parent.me.leaveSub', { name })}
          right={<Icon icon={ChevronRight} size={20} tone="muted" />}
          onPress={() => router.push('/parent/me/leave')}
        />
      </Panel>
      <Panel flat>
        <Row
          first
          left={<IconTile icon={ShieldCheck} tone="n" />}
          title={t('parent.data.title')}
          sub={t('parent.me.dataSub')}
          right={<Icon icon={ChevronRight} size={20} tone="muted" />}
          onPress={() => router.push('/parent/me/data')}
        />
        {pin.childrenHere > 0 ? (
          <Row
            left={<IconTile icon={KeyRound} tone="n" />}
            title={t('parent.pin.rowTitle')}
            sub={pin.hasPin ? t('parent.pin.rowChange') : t('parent.pin.rowSet')}
            right={<Icon icon={ChevronRight} size={20} tone="muted" />}
            onPress={() => router.push('/parent/me/pin')}
          />
        ) : null}
        <Row
          left={<IconTile icon={UserRound} tone="n" />}
          title={t('profile.title')}
          sub={t('parent.me.profileSub')}
          right={<Icon icon={ChevronRight} size={20} tone="muted" />}
          onPress={() => router.push('/parent/profile')}
        />
        <Row
          left={<IconTile icon={Settings} tone="n" />}
          title={t('parent.me.settings')}
          sub={t('parent.me.settingsSub')}
          right={<Icon icon={ChevronRight} size={20} tone="muted" />}
          onPress={() => router.push('/settings')}
        />
        <Row
          left={<IconTile icon={LogOut} tone="n" />}
          title={t('parent.signOut')}
          sub={me}
          right={<Icon icon={ChevronRight} size={20} tone="muted" />}
          onPress={() =>
            signOut().catch((error: unknown) =>
              toast.show(t(toAppError(error).messageKey), 'error'),
            )
          }
        />
      </Panel>
    </Body>
  );
}

type MeTab = 'children' | 'leave' | 'data' | 'profile' | 'pin';

/** W-P-Me: the parent on the left with a list of parts, the part picked on the right. */
function WideMe({ child }: { child: Child }) {
  const { t } = useTranslation();
  const [tab, setTab] = useState<MeTab>('children');
  const pin = usePinOnThisPhone();
  const tabs: { key: MeTab; label: string }[] = [
    { key: 'children', label: t('parent.me.children') },
    { key: 'leave', label: t('parent.leave.title') },
    { key: 'data', label: t('parent.data.title') },
    { key: 'profile', label: t('parent.me.profileTab') },
    ...(pin.childrenHere > 0 ? [{ key: 'pin' as const, label: t('parent.pin.rowTitle') }] : []),
  ];
  return (
    <View className="w-full max-w-content flex-1 flex-row gap-4 self-center px-8 pt-2">
      <View className="w-72 gap-3">
        <ProfileCard />
        <Panel flat>
          {tabs.map((entry, index) => (
            <Pressable
              key={entry.key}
              accessibilityRole="tab"
              aria-selected={tab === entry.key}
              onPress={() =>
                entry.key === 'pin' ? router.push('/parent/me/pin') : setTab(entry.key)
              }
              className={cn(
                'min-h-14 flex-row items-center gap-3 px-4 py-3 hover:bg-subtle',
                index > 0 && 'border-t border-default',
                tab === entry.key && 'bg-accent-soft',
              )}
            >
              <Text variant="bodyStrong" className="flex-1">
                {entry.label}
              </Text>
              <Icon icon={ChevronRight} size={20} tone="muted" />
            </Pressable>
          ))}
        </Panel>
      </View>
      <View className="min-w-0 flex-1">
        {tab === 'children' ? <ChildrenPane activeId={child.studentId} /> : null}
        {tab === 'leave' ? <LeaveList child={child} /> : null}
        {tab === 'data' ? <DataBody child={child} /> : null}
        {tab === 'profile' ? <ProfilePane /> : null}
      </View>
    </View>
  );
}

function ProfilePane() {
  const { t } = useTranslation();
  const { state } = useSession();
  const details = useMyDetails();
  const { children } = useActiveChild();
  const branches = [...new Set(children.map((c) => c.branchName))];
  const fields = [
    {
      label: t('parent.me.name'),
      value: state.status === 'signedIn' ? state.user.profile.fullName : '',
    },
    { label: t('parent.me.phone'), value: details.data?.contactPhone ?? null },
    { label: t('parent.me.email'), value: details.data?.contactEmail ?? null },
    { label: t('parent.me.branch'), value: branches.join(', ') || null },
  ];
  return (
    <Body>
      <Panel flat>
        {fields.map((field, index) => (
          <View
            key={field.label}
            className={cn('gap-0.5 px-4 py-3', index > 0 && 'border-t border-default')}
          >
            <Text variant="small" tone="muted">
              {field.label}
            </Text>
            <Text variant="bodyStrong" tone={field.value ? 'primary' : 'muted'}>
              {field.value || t('parent.me.notSet')}
            </Text>
          </View>
        ))}
      </Panel>
      <Button
        variant="secondary"
        label={t('parent.me.editProfile')}
        onPress={() => router.push('/parent/profile')}
        className="self-start"
      />
    </Body>
  );
}

function ChildrenPane({ activeId }: { activeId: string }) {
  const { t } = useTranslation();
  const toast = useToast();
  const { children } = useActiveChild();
  const setChild = useParentChild((s) => s.setChild);
  const pin = usePinOnThisPhone();
  const [sheet, setSheet] = useState(false);
  return (
    <Body>
      <Panel flat>
        {children.map((c, index) => {
          const on = c.studentId === activeId;
          return (
            <Row
              key={c.studentId}
              first={index === 0}
              left={<InitialsAvatar name={c.fullName} soft={!on} />}
              title={c.fullName}
              sub={[childLine(c), c.admissionNo].filter(Boolean).join(' · ')}
              right={
                on ? (
                  <StatusLabel status="approved" label={t('parent.me.viewing')} />
                ) : (
                  <Button
                    label={t('parent.home.switch')}
                    variant="outline"
                    onPress={() => {
                      setChild(c.studentId);
                      toast.show(t('accounts.nowViewing', { name: firstName(c.fullName) }));
                    }}
                  />
                )
              }
            />
          );
        })}
      </Panel>
      <View className="flex-row">
        <Button
          label={t('accounts.addChild')}
          icon={UserPlus}
          variant="outline"
          onPress={() => router.push(pin.hasPin ? '/add-child' : '/parent/me/pin?next=add-child')}
        />
      </View>
      <ChildSwitchSheet
        visible={sheet}
        onClose={() => setSheet(false)}
        kids={children}
        activeId={activeId}
      />
    </Body>
  );
}
