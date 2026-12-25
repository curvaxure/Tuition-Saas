import { router, usePathname } from 'expo-router';
import {
  ArrowLeft,
  ArrowLeftRight,
  Bell,
  Building2,
  LifeBuoy,
  LogOut,
  Settings,
  UserRound,
} from 'lucide-react-native';
import { useState, type ReactNode } from 'react';
import { useTranslation } from 'react-i18next';
import { Pressable, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import { PersonAvatar } from '@/components/files/PersonAvatar';
import {
  Badge,
  Heading,
  IconButton,
  Menu,
  useMenuAnchor,
  useToast,
  type MenuItem,
} from '@/components/ui';
import { sectionFor } from '@/features/auth/roleHome';
import { useSession } from '@/features/auth/SessionProvider';
import { useUnreadCount } from '@/features/notifications/queries';
import { useMyDetails } from '@/features/profile/queries';
import { toAppError } from '@/lib/errors';

import { AccountSwitcher } from './AccountSwitcher';

interface TopBarProps {
  title: string;
  /** Shows a back arrow (screens outside the role menu, e.g. Settings). */
  onBack?: () => void;
  /** Extra controls before the bell, e.g. branch and year pickers on wide screens. */
  right?: ReactNode;
  /** Adds the status-bar inset (phones, where the bar is at the very top). */
  insetTop?: boolean;
}

const STANDALONE_PAGES = [
  '/notifications',
  '/settings',
  '/report-problem',
  '/choose-centre',
] as const;
type StandalonePage = (typeof STANDALONE_PAGES)[number];

function isStandalonePage(path: string): boolean {
  return (STANDALONE_PAGES as readonly string[]).includes(path);
}

/** Title, notification bell and account menu (settings, report a problem, sign out). */
export function TopBar({ title, onBack, right, insetTop = false }: TopBarProps) {
  const { t } = useTranslation();
  const toast = useToast();
  const insets = useSafeAreaInsets();
  const { state, signOut } = useSession();
  const [menuOpen, setMenuOpen] = useState(false);
  const { ref: anchorRef, anchor, measure: measureAnchor } = useMenuAnchor();
  const pathname = usePathname();
  const name = state.status === 'signedIn' ? state.user.profile.fullName : '';
  const student = state.status === 'signedIn' && state.user.profile.role === 'student';
  const unread = useUnreadCount(state.status === 'signedIn').data ?? 0;
  const photo = useMyDetails(state.status === 'signedIn').data?.avatarFileId ?? null;
  // Inbox, Settings and Report a problem open over the app. Opening the one
  // already shown does nothing, and moving between them replaces the page,
  // so one Back always returns to the app screen.
  const openPage = (page: StandalonePage, params?: Record<string, string>) => {
    if (pathname === page) return;
    const target = params ? { pathname: page, params } : page;
    if (isStandalonePage(pathname)) router.replace(target);
    else router.push(target);
  };
  // Profile is a page of the role section, so it keeps the menus around it.
  const openProfile = () => {
    if (state.status !== 'signedIn') return;
    const target = `/${sectionFor(state.user.profile.role)}/profile`;
    if (pathname === target) return;
    if (isStandalonePage(pathname)) router.replace(target as never);
    else router.push(target as never);
  };
  const commonItems: MenuItem[] = [
    {
      key: 'profile',
      label: t('profile.title'),
      icon: UserRound,
      onPress: openProfile,
    },
    {
      key: 'settings',
      label: t('shell.settings'),
      icon: Settings,
      onPress: () => openPage('/settings'),
    },
    {
      key: 'report',
      label: t('shell.reportProblem'),
      icon: LifeBuoy,
      // The screen they were on goes with the report.
      onPress: () => openPage('/report-problem', { from: pathname }),
    },
  ];
  // SaaS M5: a Centre head who also teaches moves between the two views,
  // and staff who work at several centres open Choose centre.
  const profile = state.status === 'signedIn' ? state.user.profile : null;
  const inTeacherView = pathname === '/teacher' || pathname.startsWith('/teacher/');
  const staffItems: MenuItem[] =
    profile && profile.role !== 'student'
      ? [
          ...(profile.role === 'super_admin' && profile.teaches
            ? [
                {
                  key: 'switch-view',
                  label: inTeacherView ? t('policies.view.toHead') : t('policies.view.toTeacher'),
                  icon: ArrowLeftRight,
                  onPress: () => router.replace(inTeacherView ? '/staff' : '/teacher'),
                },
              ]
            : []),
          {
            key: 'switch-centre',
            label: t('policies.view.switchCentre'),
            icon: Building2,
            onPress: () => openPage('/choose-centre'),
          },
        ]
      : [];

  return (
    <View
      style={insetTop ? { paddingTop: insets.top } : undefined}
      className="border-b border-default bg-surface"
    >
      <View className="min-h-14 flex-row items-center gap-1 px-2 tablet:px-4">
        {onBack ? (
          <IconButton icon={ArrowLeft} accessibilityLabel={t('shell.back')} onPress={onBack} />
        ) : null}
        <Heading variant="heading" numberOfLines={1} className={onBack ? 'flex-1' : 'flex-1 pl-2'}>
          {title}
        </Heading>
        {right}
        <View>
          <IconButton
            icon={Bell}
            accessibilityLabel={
              unread > 0
                ? t('notifications.bellUnread', { count: unread })
                : t('shell.notifications')
            }
            onPress={() => openPage('/notifications')}
          />
          {unread > 0 ? (
            <View
              pointerEvents="none"
              className="absolute right-1 top-1"
              aria-hidden
              accessibilityElementsHidden
              importantForAccessibility="no-hide-descendants"
            >
              <Badge count={unread} />
            </View>
          ) : null}
        </View>
        {student ? (
          <AccountSwitcher extraItems={commonItems} />
        ) : (
          <Pressable
            accessibilityRole="button"
            accessibilityLabel={t('shell.accountMenu')}
            ref={anchorRef}
            onPress={() => {
              measureAnchor();
              setMenuOpen(true);
            }}
            className="h-12 w-12 items-center justify-center rounded-full hover:bg-subtle active:bg-subtle"
          >
            <PersonAvatar name={name} fileId={photo} />
          </Pressable>
        )}
      </View>
      <Menu
        visible={menuOpen}
        onClose={() => setMenuOpen(false)}
        anchor={anchor}
        title={name || t('shell.accountMenu')}
        items={[
          ...staffItems,
          ...commonItems,
          {
            key: 'sign-out',
            label: t('scaffold.signOut'),
            icon: LogOut,
            tone: 'danger',
            onPress: () => {
              signOut().catch((error: unknown) =>
                toast.show(t(toAppError(error).messageKey), 'error'),
              );
            },
          },
        ]}
      />
    </View>
  );
}
