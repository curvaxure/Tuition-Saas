import { router } from 'expo-router';
import { ChevronDown, LockKeyhole, LogOut, UserPlus, UserRound } from 'lucide-react-native';
import { useState } from 'react';
import { useTranslation } from 'react-i18next';
import { Pressable } from 'react-native';

import { PersonAvatar } from '@/components/files/PersonAvatar';
import { Icon, Menu, Text, useMenuAnchor, useToast, type MenuItem } from '@/components/ui';
import { useSession } from '@/features/auth/SessionProvider';
import { useMyDetails } from '@/features/profile/queries';
import { cn } from '@/lib/cn';
import { toAppError } from '@/lib/errors';
import { useBreakpoint } from '@/lib/useBreakpoint';
import { firstName } from '@/lib/names';
import { MAX_CHILDREN, MAX_PARENTS } from '@/services/authService';

/**
 * Students' account button (ui-context.md "Student: Switch child"). With
 * one child it is the avatar menu plus "Add another child"; with more, it
 * shows the active child's name and the menu lists every child.
 */
export function AccountSwitcher({ extraItems }: { extraItems: readonly MenuItem[] }) {
  const { t } = useTranslation();
  const toast = useToast();
  const { state, otherAccounts, switchAccount, signOut } = useSession();
  const [open, setOpen] = useState(false);
  const { ref: anchorRef, anchor, measure: measureAnchor } = useMenuAnchor();
  const photo = useMyDetails(state.status === 'signedIn').data?.avatarFileId ?? null;
  const wide = useBreakpoint() !== 'phone';
  if (state.status !== 'signedIn') return null;

  const me = state.user.profile;
  const name = firstName(me.fullName);
  const siblings = otherAccounts.length > 0;
  // M3: a parent's login on this phone opens behind their PIN.
  const children = otherAccounts.filter((a) => a.role === 'student');
  const parents = otherAccounts.filter((a) => a.role === 'parent');
  const showError = (error: unknown) => toast.show(t(toAppError(error).messageKey), 'error');

  const items: MenuItem[] = [
    ...(siblings
      ? [
          { key: me.id, label: me.fullName, icon: UserRound, selected: true, onPress: () => {} },
          ...parents.map((account) => ({
            key: account.userId,
            label: t('parent.pin.parentRow', { name: account.fullName }),
            icon: LockKeyhole,
            selected: false,
            onPress: () => router.push({ pathname: '/pin-switch', params: { to: account.userId } }),
          })),
          ...children.map((account) => ({
            key: account.userId,
            label: account.fullName,
            icon: UserRound,
            selected: false,
            onPress: () => {
              switchAccount(account.userId)
                .then((user) => {
                  toast.show(t('accounts.nowViewing', { name: firstName(user.profile.fullName) }));
                  router.replace('/');
                })
                .catch(showError);
            },
          })),
        ]
      : []),
    ...(children.length + 1 < MAX_CHILDREN
      ? [
          {
            key: 'add',
            label: t('accounts.addChild'),
            icon: UserPlus,
            onPress: () => router.push('/add-child'),
          },
        ]
      : []),
    ...(parents.length < MAX_PARENTS
      ? [
          {
            key: 'add-parent',
            label: t('parent.addParent.menu'),
            icon: UserPlus,
            onPress: () => router.push('/add-parent'),
          },
        ]
      : []),
    ...extraItems,
    {
      key: 'sign-out',
      label: siblings ? t('accounts.signOutChild', { name }) : t('scaffold.signOut'),
      icon: LogOut,
      tone: 'danger',
      onPress: () => {
        signOut()
          .then(() => router.replace('/'))
          .catch(showError);
      },
    },
  ];

  return (
    <>
      <Pressable
        accessibilityRole="button"
        accessibilityLabel={
          siblings ? t('accounts.switchChildFor', { name }) : t('shell.accountMenu')
        }
        ref={anchorRef}
        onPress={() => {
          measureAnchor();
          setOpen(true);
        }}
        // Phones: the 32 px avatar (canvas S-Home). Wide screens: a chip with
        // the avatar, first name and a chevron (canvas W-S-Home).
        className={cn(
          'flex-row items-center justify-center gap-2 rounded-full hover:bg-subtle active:bg-subtle',
          wide ? 'min-h-10 border border-default py-1 pl-1 pr-2.5' : 'min-h-12 min-w-12 px-1',
        )}
      >
        <PersonAvatar name={me.fullName} fileId={photo} size="sm" />
        {siblings || wide ? (
          <Text variant="label" numberOfLines={1} className="font-bold">
            {name}
          </Text>
        ) : null}
        {wide ? <Icon icon={ChevronDown} size={16} tone="muted" /> : null}
      </Pressable>
      <Menu
        visible={open}
        onClose={() => setOpen(false)}
        anchor={anchor}
        title={siblings ? t('accounts.switchChild') : me.fullName}
        items={items}
      />
    </>
  );
}
