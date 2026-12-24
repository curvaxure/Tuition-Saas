import clientLogo from '@client/logo.png';
import Constants from 'expo-constants';
import { TabTrigger } from 'expo-router/ui';
import { PanelLeftClose, PanelLeftOpen } from 'lucide-react-native';
import { useState } from 'react';
import { useTranslation } from 'react-i18next';
import { PanResponder, Platform, ScrollView, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import { IconButton, Image, Text } from '@/components/ui';
import { cn } from '@/lib/cn';
import { clampSideNavWidth, SIDE_NAV_WIDTH, useSideNav } from '@/stores/sideNav';

import type { NavItem } from './navConfig';
import { NavButton } from './NavButton';

/** Dragging the edge further left than this folds the menu to icons. */
const COLLAPSE_BELOW = 150;
const STEP = 20;

/**
 * Tablet and desktop: left menu. The button next to the app name folds it
 * to icons; dragging its right edge (or arrow keys on the edge) sets the
 * width, 200-400 px. Both are kept on the device.
 */
export function SideNav({ items, active }: { items: readonly NavItem[]; active?: NavItem }) {
  const { t } = useTranslation();
  const insets = useSafeAreaInsets();
  const { width, collapsed, setWidth, setCollapsed } = useSideNav();
  const shown = collapsed ? SIDE_NAV_WIDTH.collapsed : width;

  return (
    <View
      accessibilityRole="menu"
      // Above the page, so the resize edge (4 px past the border) can be grabbed.
      style={{ paddingTop: insets.top, paddingBottom: insets.bottom, width: shown, zIndex: 10 }}
      className="border-r border-default bg-surface"
    >
      <View
        className={cn(
          'min-h-14 flex-row items-center gap-3 pl-4 pr-2',
          collapsed && 'justify-center px-0',
        )}
      >
        {collapsed ? null : (
          <>
            <Image
              source={clientLogo}
              accessibilityIgnoresInvertColors
              contentFit="contain"
              className="h-8 w-8 rounded-md"
            />
            <Text variant="bodyStrong" numberOfLines={1} className="flex-1">
              {Constants.expoConfig?.name}
            </Text>
          </>
        )}
        <IconButton
          icon={collapsed ? PanelLeftOpen : PanelLeftClose}
          tone="secondary"
          accessibilityLabel={collapsed ? t('shell.expandMenu') : t('shell.collapseMenu')}
          onPress={() => setCollapsed(!collapsed)}
        />
      </View>
      <ScrollView showsVerticalScrollIndicator={false} contentContainerClassName="gap-1 p-3">
        {items.map((entry) => (
          <TabTrigger key={entry.name} name={entry.name} asChild>
            <NavButton item={entry} active={entry === active} variant="side" compact={collapsed} />
          </TabTrigger>
        ))}
      </ScrollView>
      {collapsed ? null : (
        <ResizeHandle width={width} onResize={setWidth} label={t('shell.menuWidth')} />
      )}
    </View>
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
      style={[
        { position: 'absolute', top: 0, bottom: 0, right: -4, width: 8, zIndex: 10 },
        Platform.OS === 'web' ? ({ cursor: 'col-resize', userSelect: 'none' } as object) : null,
      ]}
      className="items-center"
    >
      {/* A thin accent line while dragging. */}
      <View className={cn('h-full w-0.5', dragging ? 'bg-accent' : 'bg-transparent')} />
    </View>
  );
}
