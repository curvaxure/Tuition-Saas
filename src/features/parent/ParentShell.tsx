import { usePathname } from 'expo-router';
import { TabList, TabSlot, TabTrigger, Tabs } from 'expo-router/ui';
import { View } from 'react-native';

import { BottomTabBar } from '@/features/shell/BottomTabBar';
import {
  activeItem,
  navItemsFor,
  phoneTabsFor,
  PROFILE_ITEMS,
  SECTION_ROUTES,
  sideNavSections,
} from '@/features/shell/navConfig';
import { SideNav } from '@/features/shell/SideNav';
import { useBreakpoint } from '@/lib/useBreakpoint';

/**
 * The frame around the parent screens (M3). Unlike the other roles' shell
 * there is no shared top bar: every parent screen draws the canvas header
 * itself (title, the child's name, the bell). Phones get the bottom tabs
 * on the five tab pages only (the canvas sub pages have none); tablets
 * and desktops the side menu.
 */
export function ParentShell() {
  const pathname = usePathname();
  const wide = useBreakpoint() !== 'phone';
  const items = navItemsFor('parent', []);
  const active = activeItem(pathname, [...items, PROFILE_ITEMS.parent]);
  const onTabPage = active !== undefined && pathname === active.href;

  return (
    <Tabs style={{ flex: 1, flexDirection: wide ? 'row' : 'column' }}>
      <TabList style={{ display: 'none' }}>
        {SECTION_ROUTES.parent.map((route) => (
          <TabTrigger key={route.name} name={route.name} href={route.href as never} />
        ))}
      </TabList>
      {wide ? <SideNav sections={sideNavSections('parent', items)} active={active} /> : null}
      <View className="w-full flex-1">
        <TabSlot style={{ flex: 1, minHeight: 0 }} />
        {wide || !onTabPage ? null : (
          <BottomTabBar tabs={phoneTabsFor('parent', items)} active={active} />
        )}
      </View>
    </Tabs>
  );
}
