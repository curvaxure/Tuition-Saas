import { router, usePathname } from 'expo-router';
import {
  ArrowLeftRight,
  Bell,
  Building2,
  ChevronLeft,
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
  Text,
  useMenuAnchor,
  useToast,
  type MenuItem,
} from '@/components/ui';
import { sectionFor } from '@/features/auth/roleHome';
import { useSession } from '@/features/auth/SessionProvider';
import { useUnreadCount } from '@/features/notifications/queries';
import { useMyDetails } from '@/features/profile/queries';
import { cn } from '@/lib/cn';
import { toAppError } from '@/lib/errors';
import { useBreakpoint } from '@/lib/useBreakpoint';

import { AccountSwitcher } from './AccountSwitcher';

interface TopBarProps {
  title: string;
  /** A line under the title (canvas .top .sub, e.g. "Across all branches"). */
  subtitle?: string;
  /** Shows a back arrow (screens outside the role menu, e.g. Settings). */
  onBack?: () => void;
  /** Extra controls before the bell, e.g. branch and year pickers on wide screens. */
  right?: ReactNode;
  /** Adds the status-bar inset (phones, where the bar is at the very top). */
  insetTop?: boolean;
  /** A small line above the title (canvas S-Home date). */
  caption?: string;
  /** A large greeting title (canvas S-Home "Hi, Aarav"). */
  big?: boolean;
  hideAvatar?: boolean;
  hideBell?: boolean;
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

/**
 * Title, notification bell and account menu (settings, report a problem,
 * sign out). Phones: canvas .top (14/16/8 padding, 20/26 bold title, no
 * rule under it). Tablet and desktop: canvas .wtop at the head of the page
 * (24/30 bold title, 24/32 padding, chips and the bell on the right).
 */
export function TopBar({
  title,
  subtitle,
  onBack,
  right,
  insetTop = false,
  caption,
  big = false,
  hideAvatar = false,
  hideBell = false,
}: TopBarProps) {
  const { t } = useTranslation();
  const wide = useBreakpoint() !== 'phone';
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
    <View style={insetTop ? { paddingTop: insets.top } : undefined} className="bg-base">
      <View
        className={cn(
          'flex-row items-center gap-2.5',
          wide ? 'min-h-14 px-8 pb-1 pt-6' : 'min-h-14 pb-2 pl-4 pr-2 pt-3.5',
        )}
      >
        {onBack ? (
          // Canvas .back: 40 x 40, radius 12, pulled 8 px into the edge.
          <IconButton
            icon={ChevronLeft}
            size={22}
            accessibilityLabel={t('shell.back')}
            onPress={onBack}
            className="-ml-2"
          />
        ) : null}
        {/* Phones: a short tab title keeps its width and the branch chip
            beside it gives way (canvas A-Dashboard "Dashboard" + "Andheri"). */}
        <View className={!wide && right ? 'min-w-0 shrink-0 grow' : 'min-w-0 flex-1'}>
          {caption ? (
            <Text variant="caption" tone="muted" numberOfLines={1} className="font-medium">
              {caption}
            </Text>
          ) : null}
          <Heading
            variant={wide ? 'page' : 'title'}
            numberOfLines={1}
            className={big && !wide ? 'text-stat-sm' : undefined}
          >
            {title}
          </Heading>
          {subtitle ? (
            <Text variant="small" tone="muted" numberOfLines={1} className="font-medium">
              {subtitle}
            </Text>
          ) : null}
        </View>
        {right}
        {hideBell ? null : (
          <View>
            <IconButton
              icon={Bell}
              size={22}
              accessibilityLabel={
                unread > 0
                  ? t('notifications.bellUnread', { count: unread })
                  : t('shell.notifications')
              }
              onPress={() => openPage('/notifications')}
            />
            {unread > 0 ? (
              // Canvas .dot: 8 px in from the top right of the 44 px button.
              <View
                pointerEvents="none"
                className="absolute right-2 top-2"
                aria-hidden
                accessibilityElementsHidden
                importantForAccessibility="no-hide-descendants"
              >
                <Badge count={unread} />
              </View>
            ) : null}
          </View>
        )}
        {hideAvatar ? null : student ? (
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
            <PersonAvatar name={name} fileId={photo} size="sm" />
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
