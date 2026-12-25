import { Redirect, router, usePathname } from 'expo-router';
import { TabList, TabSlot, TabTrigger, Tabs } from 'expo-router/ui';
import { useTranslation } from 'react-i18next';
import { View } from 'react-native';

import { Banner } from '@/components/ui';
import type { RoleSection } from '@/features/auth/roleHome';
import { useSession } from '@/features/auth/SessionProvider';
import { useBreakpoint } from '@/lib/useBreakpoint';

import { BottomTabBar } from './BottomTabBar';
import {
  activeItem,
  MORE_ITEM,
  navItemsFor,
  phoneTabsFor,
  PROFILE_ITEMS,
  SECTION_ROUTES,
  sideNavSections,
} from './navConfig';
import { ScopePickers } from './ScopePickers';
import { ShellHeaderHost, useCurrentShellHeader } from './shellHeader';
import { SideNav } from './SideNav';
import { TopBar } from './TopBar';
import { useActiveYear } from './useActiveYear';
import { useNavKeep } from './useNavKeep';

/**
 * The frame around every role screen (ui-context.md "Layout Patterns"):
 * phone = top bar + content + bottom tabs; tablet and desktop = side nav
 * + top bar + content (max 1200 px). One tab navigator holds every route
 * of the section; the menus show only what this person may open.
 * Used inside RequireSection, so the user is signed in and past the gates.
 */
export function AppShell({ section }: { section: RoleSection }) {
  const { t } = useTranslation();
  const pathname = usePathname();
  const breakpoint = useBreakpoint();
  const { state } = useSession();
  const signedIn = state.status === 'signedIn' ? state.user.profile : null;
  // The company's team has its own console shell (/platform).
  const profile =
    signedIn && signedIn.role !== 'platform' ? { ...signedIn, role: signedIn.role } : null;
  const staff = section === 'staff';
  const { isPastYear } = useActiveYear();
  const keep = useNavKeep(profile?.role ?? null);
  const header = useCurrentShellHeader();

  if (!profile) return null;

  // A Centre head who teaches opens the teacher section with teacher menus.
  const navRole = section === 'teacher' ? 'teacher' : profile.role;
  const items = navItemsFor(navRole, profile.permissions, keep);
  const allowed = [...items, PROFILE_ITEMS[section], ...(staff ? [MORE_ITEM] : [])];
  const active = activeItem(pathname, allowed);
  // A route this person may not open (switch off, SuperAdmin only): go home.
  const blocked = SECTION_ROUTES[section].some(
    (route) =>
      !allowed.includes(route) && activeItem(pathname, [route]) === route && route.name !== 'index',
  );
  if (blocked) return <Redirect href={`/${section}`} />;

  const wide = breakpoint !== 'phone';
  const tabs = phoneTabsFor(navRole, items);
  // Phones: a page reached through More (staff) or Me (teacher) is a sub
  // page on the canvas (A-Announcements, T-Assignments): back to that menu
  // and no tab bar, unless the screen sets its own header.
  const menuHome = staff ? '/staff/more' : section === 'teacher' ? '/teacher/me' : null;
  const overflowPage =
    !wide &&
    menuHome !== null &&
    active !== undefined &&
    active !== MORE_ITEM &&
    active !== PROFILE_ITEMS[section] &&
    !tabs.includes(active) &&
    activeItem(menuHome, allowed) !== active;
  const title = header?.title ?? (active ? t(`nav.${active.label}`) : '');
  const back = header?.back ?? (overflowPage ? true : undefined);
  const fallback = overflowPage && menuHome ? menuHome : `/${section}`;
  const onBack =
    back === undefined || back === false
      ? undefined
      : () => {
          if (typeof back === 'string') router.replace(back as never);
          else if (router.canGoBack()) router.back();
          else router.replace(fallback as never);
        };
  const hideTabs = header?.hideTabs ?? overflowPage;
  // Branch and year do not apply to your own profile.
  // Pages about the whole organisation have no branch or year picker.
  // Centre-wide setup pages (admins, years, boards, policies, support
  // access, close centre, branches) read neither (browser check, Dec 25).
  const scoped =
    staff &&
    ![
      'profile',
      'transfers',
      'consentRequests',
      'billing',
      'admins',
      'years',
      'boards',
      'policies',
      'supportAccess',
      'closeCentre',
      'branches',
    ].includes(active?.label ?? '');
  // Canvas A-Dashboard: the branch chip sits in the phone top bar of the tab
  // pages; on sub pages the title needs the room, so it joins the year row.
  const branchInBar = scoped && !overflowPage && !back;

  return (
    <Tabs style={{ flex: 1, flexDirection: wide ? 'row' : 'column' }}>
      <TabList style={{ display: 'none' }}>
        {SECTION_ROUTES[section]
          .filter((route) => !route.nested)
          .map((route) => (
            <TabTrigger key={route.name} name={route.name} href={route.href as never} />
          ))}
      </TabList>
      {wide ? <SideNav sections={sideNavSections(profile.role, items)} active={active} /> : null}
      <View className="flex-1">
        <TopBar
          title={title}
          subtitle={header?.subtitle}
          caption={header?.caption}
          big={header?.big}
          onBack={onBack}
          // Canvas sub pages (S-Assignment, T-Pay) have no bell or avatar.
          hideAvatar={header?.hideAvatar ?? (!wide && onBack !== undefined)}
          hideBell={header?.hideBell ?? (!wide && onBack !== undefined)}
          insetTop
          right={
            scoped ? (
              wide ? (
                <ScopePickers role={profile.role} className="mr-1" />
              ) : branchInBar ? (
                <ScopePickers role={profile.role} size="sm" only="branch" className="shrink" />
              ) : null
            ) : null
          }
        />
        {!wide && scoped ? (
          // The canvas phone boards show no year chip; the app keeps it (past
          // years are read only), on a slim row under the top bar.
          <View className="flex-row justify-end gap-2 px-4 pb-2">
            {branchInBar ? null : <ScopePickers role={profile.role} size="sm" only="branch" />}
            <ScopePickers role={profile.role} size="sm" only="year" />
          </View>
        ) : null}
        {scoped && isPastYear ? (
          <Banner tone="warning" message={t('shell.pastYear')} className="mx-4 mb-2 tablet:mx-8" />
        ) : null}
        {/* Full width, so the scrollbar sits at the window edge; each screen
            centres its own content (max 1200 px). */}
        <View className="w-full flex-1">
          {/* TabSlot grows to its content by default (flexShrink 0), which
              stops screens from scrolling on web; keep it to the space left. */}
          <ShellHeaderHost.Provider value>
            <TabSlot style={{ flex: 1, minHeight: 0 }} />
          </ShellHeaderHost.Provider>
        </View>
        {wide || hideTabs ? null : <BottomTabBar tabs={tabs} active={active} />}
      </View>
    </Tabs>
  );
}
