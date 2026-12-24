import AsyncStorage from '@react-native-async-storage/async-storage';
import { create } from 'zustand';
import { createJSONStorage, persist } from 'zustand/middleware';

export const SIDE_NAV_WIDTH = { default: 240, min: 200, max: 400, collapsed: 72 } as const;

/** Clamp a dragged width to the allowed range. */
export function clampSideNavWidth(width: number): number {
  return Math.round(Math.min(SIDE_NAV_WIDTH.max, Math.max(SIDE_NAV_WIDTH.min, width)));
}

interface SideNavState {
  width: number;
  collapsed: boolean;
  setWidth: (width: number) => void;
  setCollapsed: (collapsed: boolean) => void;
}

/** Side menu width and collapsed state (tablet and desktop), kept on the device. */
export const useSideNav = create<SideNavState>()(
  persist(
    (set) => ({
      width: SIDE_NAV_WIDTH.default,
      collapsed: false,
      setWidth: (width) => set({ width: clampSideNavWidth(width) }),
      setCollapsed: (collapsed) => set({ collapsed }),
    }),
    { name: 'side-nav', storage: createJSONStorage(() => AsyncStorage) },
  ),
);
