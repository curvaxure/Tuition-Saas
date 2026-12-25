import { Check, type LucideIcon } from 'lucide-react-native';
import { useRef, useState, type ComponentRef, type ReactNode } from 'react';
import { Modal, Pressable, ScrollView, useWindowDimensions, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import { cn } from '@/lib/cn';
import { useBreakpoint } from '@/lib/useBreakpoint';
import { useTheme } from '@/theme/ThemeProvider';

import { Icon } from './Icon';
import { Text } from './Text';

export interface MenuItem {
  key: string;
  label: string;
  icon?: LucideIcon;
  /** Shows a tick, e.g. the chosen option of a Select. */
  selected?: boolean;
  tone?: 'default' | 'danger';
  onPress: () => void;
}

/** Where the control that opened a menu sits on screen (window coordinates). */
export interface MenuAnchor {
  x: number;
  y: number;
  width: number;
  height: number;
}

/**
 * Lets a dropdown open under the control that opened it (tablet and
 * desktop). Put `ref` on the control and call `measure()` when opening;
 * pass `anchor` to the Menu. Until the position is known the dropdown is
 * kept invisible, so it does not jump.
 */
export function useMenuAnchor() {
  const ref = useRef<ComponentRef<typeof View>>(null);
  const [anchor, setAnchor] = useState<MenuAnchor | null>(null);
  const measure = () => {
    setAnchor(null);
    ref.current?.measureInWindow((x, y, width, height) => setAnchor({ x, y, width, height }));
  };
  return { ref, anchor, measure };
}

const GAP = 4;
const EDGE = 8;
const MIN_WIDTH = 224;
const MAX_WIDTH = 360;

/** Dropdown box next to its control: below it, or above when there is no room below. */
function anchoredStyle(
  anchor: MenuAnchor,
  screen: { width: number; height: number },
  minWidth = MIN_WIDTH,
) {
  const width = Math.min(Math.max(anchor.width, minWidth), MAX_WIDTH);
  // Line up with the control's right edge when it sits in the right half.
  const preferred =
    anchor.x + anchor.width / 2 > screen.width / 2 ? anchor.x + anchor.width - width : anchor.x;
  const left = Math.max(EDGE, Math.min(preferred, screen.width - width - EDGE));
  const below = anchor.y + anchor.height + GAP;
  const roomBelow = screen.height - below - EDGE;
  const roomAbove = anchor.y - GAP - EDGE;
  if (roomBelow >= 200 || roomBelow >= roomAbove) {
    return { left, width, top: below, maxHeight: roomBelow };
  }
  return { left, width, bottom: screen.height - anchor.y + GAP, maxHeight: roomAbove };
}

export interface MenuProps {
  visible: boolean;
  onClose: () => void;
  /** Read by screen readers and shown as the sheet title on phones. */
  title: string;
  items: readonly MenuItem[];
  /** Where the dropdown opens on wide screens when it has no anchor. */
  placement?: 'top-right' | 'top-left';
  /**
   * From `useMenuAnchor`: on wide screens the dropdown opens next to the
   * control. Null while it is being measured. Leave out for a fixed spot.
   */
  anchor?: MenuAnchor | null;
}

export interface PopoverProps {
  visible: boolean;
  onClose: () => void;
  /** Read by screen readers and shown as the sheet title on phones. */
  title: string;
  /** Where the box opens on wide screens when it has no anchor. */
  placement?: 'top-right' | 'top-left';
  /** From `useMenuAnchor`; see MenuProps. */
  anchor?: MenuAnchor | null;
  /** Narrowest the dropdown may be on wide screens (default 224). */
  minWidth?: number;
  /** Padding inside the box (phones get the sheet handle and title too). */
  padded?: boolean;
  children: ReactNode;
}

/**
 * The box a Menu or a date picker opens in: a bottom sheet on phones; on
 * tablet and desktop a dropdown under the control that opened it (no
 * dimming, like a website menu). Closes on a tap outside.
 */
export function Popover({
  visible,
  onClose,
  title,
  placement = 'top-right',
  anchor,
  minWidth,
  padded = false,
  children,
}: PopoverProps) {
  const phone = useBreakpoint() === 'phone';
  const insets = useSafeAreaInsets();
  const screen = useWindowDimensions();
  const { tokenStyle } = useTheme();
  const anchored = !phone && anchor !== undefined;
  const boxStyle = phone
    ? { paddingBottom: insets.bottom + 8 }
    : anchored
      ? anchor
        ? anchoredStyle(anchor, screen, minWidth)
        : { top: 0, left: 0, opacity: 0 }
      : { top: insets.top + 64 };

  return (
    <Modal visible={visible} transparent animationType="fade" onRequestClose={onClose}>
      {/* A Modal is a portal on web, outside the themed root view. */}
      <View style={tokenStyle} className="flex-1">
        <Pressable
          accessibilityRole="button"
          accessibilityLabel={title}
          onPress={onClose}
          className={cn('absolute inset-0', phone && 'bg-overlay')}
        />
        <View
          accessibilityViewIsModal
          style={boxStyle}
          className={cn(
            'absolute border border-default bg-surface',
            phone
              ? // Canvas .sheet: radius 24 on top, 10 top and 24 bottom padding, soft shadow.
                'bottom-0 left-0 right-0 max-h-[70%] rounded-t-sheet pb-6 pt-2.5 shadow-lg'
              : anchored
                ? 'rounded-xl py-1 shadow-lg'
                : cn('w-72 rounded-card py-2', placement === 'top-right' ? 'right-4' : 'left-4'),
            padded && 'px-2 pb-2',
          )}
        >
          {phone ? (
            <>
              {/* Canvas .grab: 40 wide, --line2. */}
              <View aria-hidden className="mb-3 h-1 w-10 self-center rounded-full bg-strong" />
              <Text variant="heading" accessibilityRole="header" className="px-5 pb-2">
                {title}
              </Text>
            </>
          ) : null}
          {children}
        </View>
      </View>
    </Modal>
  );
}

/**
 * A list of actions or choices in a Popover. Closes after a choice or a
 * tap outside.
 */
export function Menu({
  visible,
  onClose,
  title,
  items,
  placement = 'top-right',
  anchor,
}: MenuProps) {
  return (
    <Popover
      visible={visible}
      onClose={onClose}
      title={title}
      placement={placement}
      anchor={anchor}
    >
      <ScrollView>
        {items.map((item) => (
          <Pressable
            key={item.key}
            accessibilityRole={item.selected === undefined ? 'menuitem' : 'radio'}
            aria-checked={item.selected}
            accessibilityLabel={item.label}
            onPress={() => {
              onClose();
              item.onPress();
            }}
            className="min-h-12 flex-row items-center gap-3 px-5 hover:bg-subtle active:bg-subtle"
          >
            {item.icon ? (
              <Icon icon={item.icon} tone={item.tone === 'danger' ? 'error' : 'secondary'} />
            ) : null}
            <Text
              variant="bodyStrong"
              tone={item.tone === 'danger' ? 'error' : 'primary'}
              className="flex-1"
            >
              {item.label}
            </Text>
            {item.selected ? <Icon icon={Check} tone="primary" /> : null}
          </Pressable>
        ))}
      </ScrollView>
    </Popover>
  );
}
