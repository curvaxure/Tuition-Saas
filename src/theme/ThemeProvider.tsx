import { DarkTheme, DefaultTheme, ThemeProvider as NavigationTheme } from 'expo-router';
import { StatusBar } from 'expo-status-bar';
import { colorScheme as nativewindScheme, useColorScheme, vars } from 'nativewind';
import { createContext, useContext, useEffect, useMemo, type ReactNode } from 'react';
import { Platform, View } from 'react-native';

import { getClientConfig } from '@/lib/clientConfig';

import { BASE_TOKENS, themeTokens, type Scheme, type ThemeTokens } from './tokens';

export type ThemePreference = 'system' | 'light' | 'dark';

interface ThemeValue {
  scheme: Scheme;
  colors: ThemeTokens;
  /**
   * The colour tokens as CSS variables. Content that renders outside the
   * app's root view (a Modal, which is a portal on web) sets these again.
   */
  tokenStyle: ReturnType<typeof vars>;
}

const ThemeContext = createContext<ThemeValue>({
  scheme: 'light',
  colors: BASE_TOKENS.light,
  tokenStyle: vars(BASE_TOKENS.light),
});

/** Follows the system setting unless a preference was set (Settings, Unit 06). */
export function setThemePreference(preference: ThemePreference) {
  nativewindScheme.set(preference);
}

export function ThemeProvider({ children }: { children: ReactNode }) {
  const { colorScheme } = useColorScheme();
  const scheme: Scheme = colorScheme === 'dark' ? 'dark' : 'light';
  const accent = getClientConfig().accent[scheme];

  const value = useMemo(() => {
    const colors = themeTokens(scheme, accent);
    return { scheme, colors, tokenStyle: vars(colors) };
  }, [scheme, accent]);
  // Screens and navigators use the same background and text colours.
  const navigationTheme = useMemo(() => {
    const base = scheme === 'dark' ? DarkTheme : DefaultTheme;
    return {
      ...base,
      colors: {
        ...base.colors,
        primary: value.colors['--accent-primary-text'],
        background: value.colors['--bg-base'],
        card: value.colors['--bg-surface'],
        text: value.colors['--text-primary'],
        border: value.colors['--border-default'],
      },
    };
  }, [scheme, value]);

  // Web: the browser's own parts (scrollbars, form controls) follow the theme.
  useEffect(() => {
    if (Platform.OS !== 'web' || typeof document === 'undefined') return;
    const root = document.documentElement;
    root.style.colorScheme = scheme;
    root.style.setProperty('--scroll-thumb', value.colors['--border-strong']);
    root.style.backgroundColor = value.colors['--bg-base'];
  }, [scheme, value]);

  return (
    <ThemeContext.Provider value={value}>
      <View style={value.tokenStyle} className="flex-1 bg-base">
        <StatusBar style={scheme === 'dark' ? 'light' : 'dark'} />
        <NavigationTheme value={navigationTheme}>{children}</NavigationTheme>
      </View>
    </ThemeContext.Provider>
  );
}

export function useTheme(): ThemeValue {
  return useContext(ThemeContext);
}
