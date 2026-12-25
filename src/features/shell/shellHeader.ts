import { NavigationContext } from 'expo-router/react-navigation';
import { createContext, useContext, useEffect } from 'react';
import { create } from 'zustand';

/**
 * What a screen asks the app shell to draw in its top bar (canvas: every
 * board has one header that belongs to the screen). Leave a field out to
 * keep the shell's default (the menu label as the title, the bell, the
 * account button, the phone tab bar).
 */
export interface ShellHeader {
  /** Replaces the menu label (canvas .top h1). */
  title?: string;
  /** A line under the title (canvas .top .sub, e.g. "December 2026"). */
  subtitle?: string;
  /** A small line above the title (canvas S-Home "Mon, 16 Dec"). */
  caption?: string;
  /** A large greeting title (canvas S-Home "Hi, Aarav": 24/30 bold). */
  big?: boolean;
  /**
   * A back arrow: true goes back (or to the section home when there is no
   * history); a string is the page to open instead.
   */
  back?: boolean | string;
  /** Sub pages on phones have no tab bar (canvas). */
  hideTabs?: boolean;
  /** The account button (avatar) is left out (canvas S-Me). */
  hideAvatar?: boolean;
  /** The bell is left out. */
  hideBell?: boolean;
}

interface ShellHeaderState {
  /** The focused screen's header, keyed so a stale one is never shown. */
  owner: symbol | null;
  header: ShellHeader | null;
  show: (owner: symbol, header: ShellHeader) => void;
  hide: (owner: symbol) => void;
}

export const useShellHeaderStore = create<ShellHeaderState>((set, get) => ({
  owner: null,
  header: null,
  show: (owner, header) => set({ owner, header }),
  hide: (owner) => {
    if (get().owner === owner) set({ owner: null, header: null });
  },
}));

/**
 * Sets the top bar for this screen while it is focused (tab screens stay
 * mounted, so focus decides whose header shows). Outside a navigator (tests)
 * the header is set on mount.
 */
export function useShellHeader(header: ShellHeader | null): void {
  const navigation = useContext(NavigationContext);
  const key = header ? JSON.stringify(header) : '';
  useEffect(() => {
    if (!key) return;
    const owner = Symbol('shell-header');
    const value = JSON.parse(key) as ShellHeader;
    const { show, hide } = useShellHeaderStore.getState();
    if (!navigation) {
      show(owner, value);
      return () => hide(owner);
    }
    if (navigation.isFocused()) show(owner, value);
    const offFocus = navigation.addListener('focus', () => show(owner, value));
    const offBlur = navigation.addListener('blur', () => hide(owner));
    return () => {
      offFocus();
      offBlur();
      hide(owner);
    };
  }, [navigation, key]);
}

/**
 * True inside the role shell (AppShell), which draws the screen's header
 * in its top bar. A shared screen used elsewhere (the parent shell, a
 * standalone page) draws its own header instead.
 */
export const ShellHeaderHost = createContext(false);

/** True when a shell will draw what useShellHeader asks for. */
export function useHasShellHeader(): boolean {
  return useContext(ShellHeaderHost);
}

/** The header the focused screen asked for, if any. */
export function useCurrentShellHeader(): ShellHeader | null {
  return useShellHeaderStore((state) => state.header);
}
