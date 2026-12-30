import { router, usePathname } from 'expo-router';
import { TabTrigger } from 'expo-router/ui';
import {
  GraduationCap,
  LogOut,
  PanelLeftClose,
  PanelLeftOpen,
  Settings,
  type LucideIcon,
} from 'lucide-react-native';
import { useState } from 'react';
import { useTranslation } from 'react-i18next';
import { PanResponder, Platform, Pressable, ScrollView, StyleSheet, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import { Icon, IconButton, Text, useToast } from '@/components/ui';
import { useSession } from '@/features/auth/SessionProvider';
import { cn } from '@/lib/cn';
import { toAppError } from '@/lib/errors';
import { useCentre } from '@/stores/centre';
import { clampSideNavWidth, SIDE_NAV_WIDTH, useSideNav } from '@/stores/sideNav';

import type { NavItem, NavSection } from './navConfig';
import { NavButton } from './NavButton';

/** Dragging the edge further left than this folds the menu to icons. */
const COLLAPSE_BELOW = 150;
const STEP = 20;
const EDGE_STYLE = StyleSheet.flatten([
  { position: 'absolute', top: 0, bottom: 0, right: -4, width: 8, zIndex: 10 },
  Platform.OS === 'web' ? ({ cursor: 'col-resize', userSelect: 'none' } as object) : null,
]);

/**
 * Tablet and desktop: left menu (canvas .side: 248 wide, 20/14 padding, a
 * dark logo tile with the centre's name, the menu in groups, Settings and
 * Sign out at the bottom). The button next to the name folds it to icons;
 * dragging its right edge (or arrow keys on the edge) sets the width,
 * 200-400 px. Both are kept on the device.
 */
export function SideNav({
  sections,
  active,
}: {
  sections: readonly NavSection[];
  active?: NavItem;
}) {
  const { t } = useTranslation();
  const toast = useToast();
  const insets = useSafeAreaInsets();
  const pathname = usePathname();
  const { signOut } = useSession();
  const centreName = useCentre((state) => state.centre?.name) ?? t('saas.brandName');
  const { width, collapsed, setWidth, setCollapsed } = useSideNav();
  const shown = collapsed ? SIDE_NAV_WIDTH.collapsed : width;
  const openSettings = () => {
    if (pathname !== '/settings') router.push('/settings');
  };

  return (
    <View
      accessibilityRole="menu"
      // Above the page, so the resize edge (4 px past the border) can be grabbed.
      style={{ paddingTop: insets.top, paddingBottom: insets.bottom, width: shown, zIndex: 10 }}
      className="border-r border-default bg-base"
    >
      <View
        className={cn(
          'flex-row items-center gap-2 pb-2 pl-5 pr-2 pt-4',
          collapsed && 'justify-center px-0',
        )}
      >
        {collapsed ? null : (
          <>
            {/* Canvas: a 36 px ink tile (radius 12) with a yellow cap. */}
            <View aria-hidden className="h-9 w-9 items-center justify-center rounded-lg bg-ink">
              <Icon icon={GraduationCap} size={20} tone="accentFill" />
            </View>
            <Text numberOfLines={1} className="flex-1 font-bold text-lead">
              {centreName}
            </Text>
          </>
        )}
        <IconButton
          icon={collapsed ? PanelLeftOpen : PanelLeftClose}
          tone="muted"
          accessibilityLabel={collapsed ? t('shell.expandMenu') : t('shell.collapseMenu')}
          onPress={() => setCollapsed(!collapsed)}
        />
      </View>
      <ScrollView
        showsVerticalScrollIndicator={false}
        className="flex-1"
        contentContainerClassName="flex-grow gap-1 px-3.5 pb-5"
      >
        {sections.map((section) => (
          <View key={section.group ?? 'main'} className="gap-1">
            {section.group && !collapsed ? (
              // Canvas .side .grp: 11 px bold uppercase, muted, 14/12/4 padding.
              <Text
                accessibilityRole="header"
                tone="muted"
                className="px-3 pb-1 pt-3.5 font-bold text-micro uppercase tracking-eyebrow"
              >
                {t(`shell.navGroups.${section.group}`)}
              </Text>
            ) : null}
            {section.items.map((entry) =>
              entry.nested ? (
                // A page inside another tab's folder opens by its address.
                <NavButton
                  key={entry.name}
                  item={entry}
                  active={entry === active}
                  variant="side"
                  compact={collapsed}
                  onPress={() => {
                    if (pathname !== entry.href) router.push(entry.href as never);
                  }}
                />
              ) : (
                <TabTrigger key={entry.name} name={entry.name} asChild>
                  <NavButton
                    item={entry}
                    active={entry === active}
                    variant="side"
                    compact={collapsed}
                  />
                </TabTrigger>
              ),
            )}
          </View>
        ))}
        <View className="mt-auto gap-1 pt-3.5">
          <FooterButton
            icon={Settings}
            label={t('shell.settings')}
            compact={collapsed}
            onPress={openSettings}
          />
          <FooterButton
            icon={LogOut}
            label={t('scaffold.signOut')}
            compact={collapsed}
            onPress={() => {
              signOut().catch((error: unknown) =>
                toast.show(t(toAppError(error).messageKey), 'error'),
              );
            }}
          />
        </View>
      </ScrollView>
      {collapsed ? null : (
        <ResizeHandle width={width} onResize={setWidth} label={t('shell.menuWidth')} />
      )}
    </View>
  );
}

/** Settings and Sign out at the foot of the menu, styled as menu rows (canvas .nav). */
function FooterButton({
  icon,
  label,
  compact,
  onPress,
}: {
  icon: LucideIcon;
  label: string;
  compact: boolean;
  onPress: () => void;
}) {
  return (
    <Pressable
      accessibilityRole="button"
      accessibilityLabel={label}
      onPress={onPress}
      className={cn(
        'min-h-11 flex-row items-center gap-3 rounded-lg px-3 hover:bg-subtle active:bg-subtle',
        compact && 'justify-center px-0',
      )}
    >
      <Icon icon={icon} tone="secondary" />
      {compact ? null : (
        <Text variant="label" tone="secondary" numberOfLines={1} className="flex-1">
          {label}
        </Text>
      )}
    </Pressable>
  );
}

/** Drag handlers; they read and set the width through the store, not React state. */
function createResizeResponder(setDragging: (dragging: boolean) => void) {
  let start = 0;
  return PanResponder.create({
    onStartShouldSetPanResponder: () => true,
    onMoveShouldSetPanResponder: () => true,
    onPanResponderGrant: () => {
      start = useSideNav.getState().width;
      setDragging(true);
    },
    onPanResponderMove: (_event, gesture) => {
      useSideNav.getState().setWidth(start + gesture.dx);
    },
    onPanResponderRelease: (_event, gesture) => {
      setDragging(false);
      if (start + gesture.dx < COLLAPSE_BELOW) {
        const { setWidth, setCollapsed } = useSideNav.getState();
        setWidth(start);
        setCollapsed(true);
      }
    },
    onPanResponderTerminate: () => setDragging(false),
  });
}

/** The menu's right edge: drag to resize; arrow keys when focused (web). */
function ResizeHandle({
  width,
  onResize,
  label,
}: {
  width: number;
  onResize: (width: number) => void;
  label: string;
}) {
  const [dragging, setDragging] = useState(false);
  const [responder] = useState(() => createResizeResponder(setDragging));
  const nudge = (step: number) => onResize(clampSideNavWidth(width + step));

  return (
    <View
      {...responder.panHandlers}
      accessible
      focusable
      accessibilityRole="adjustable"
      accessibilityLabel={label}
      accessibilityValue={{ min: SIDE_NAV_WIDTH.min, max: SIDE_NAV_WIDTH.max, now: width }}
      accessibilityActions={[{ name: 'increment' }, { name: 'decrement' }]}
      onAccessibilityAction={(event) =>
        nudge(event.nativeEvent.actionName === 'increment' ? STEP : -STEP)
      }
      {...(Platform.OS === 'web'
        ? {
            onKeyDown: (event: unknown) => {
              const key = event as { key: string; preventDefault: () => void };
              if (key.key === 'ArrowRight' || key.key === 'ArrowLeft') {
                key.preventDefault();
                nudge(key.key === 'ArrowRight' ? STEP : -STEP);
              }
            },
          }
        : null)}
      // An object, not an array: NativeWind pushes class names into a style array.
      style={EDGE_STYLE}
      className="items-center"
    >
      {/* A thin accent line while dragging. */}
      <View className={cn('h-full w-0.5', dragging ? 'bg-accent' : 'bg-transparent')} />
    </View>
  );
}
