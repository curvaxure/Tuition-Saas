// Single source of the colour tokens in context/ui-context.md. The ThemeProvider turns
// them into CSS variables (read by the Tailwind classes) and hands the same values to
// code that needs a colour value (icons, spinners, placeholder text).
import type { AccentColours } from '../../clients/types';

export type Scheme = 'light' | 'dark';

export const TOKEN_NAMES = [
  '--bg-base',
  '--bg-surface',
  '--bg-subtle',
  '--text-primary',
  '--text-secondary',
  '--text-muted',
  '--accent-primary',
  '--text-on-accent',
  '--accent-primary-text',
  '--accent-primary-strong',
  '--accent-primary-soft',
  '--accent-secondary',
  '--accent-secondary-strong',
  '--accent-secondary-soft',
  '--accent-secondary-text',
  '--text-on-secondary',
  '--accent-tertiary-text',
  '--accent-tertiary-soft',
  '--border-default',
  '--border-strong',
  '--focus-ring',
  '--state-error',
  '--state-error-soft',
  '--state-success',
  '--state-success-soft',
  '--state-warning',
  '--state-warning-soft',
  '--state-info',
  '--state-info-soft',
  '--chart-mark',
  '--overlay',
] as const;

export type TokenName = (typeof TOKEN_NAMES)[number];
export type ThemeTokens = Record<TokenName, string>;

export const BASE_TOKENS: Record<Scheme, ThemeTokens> = {
  light: {
    '--bg-base': '#FFFFFF',
    '--bg-surface': '#FFFFFF',
    '--bg-subtle': '#F5F3EF',
    '--text-primary': '#1C1A17',
    '--text-secondary': '#45413A',
    '--text-muted': '#6B665C',
    '--accent-primary': '#FFDA08',
    '--text-on-accent': '#1C1A17',
    '--accent-primary-text': '#806A00',
    '--accent-primary-strong': '#F0CB00',
    '--accent-primary-soft': '#FFF8D6',
    '--accent-secondary': '#2F4FD8',
    '--accent-secondary-strong': '#2440B8',
    '--accent-secondary-soft': '#ECF0FF',
    '--accent-secondary-text': '#2F4FD8',
    '--text-on-secondary': '#FFFFFF',
    '--accent-tertiary-text': '#6B3FD1',
    '--accent-tertiary-soft': '#F1EBFF',
    '--border-default': '#EFECE6',
    '--border-strong': '#DDD8CE',
    '--focus-ring': '#806A00',
    '--state-error': '#C62828',
    '--state-error-soft': '#FDECEC',
    '--state-success': '#1B7F45',
    '--state-success-soft': '#E7F6EE',
    '--state-warning': '#A15C00',
    '--state-warning-soft': '#FFF1DE',
    '--state-info': '#2F4FD8',
    '--state-info-soft': '#ECF0FF',
    '--chart-mark': '#A88D00',
    '--overlay': 'rgba(28, 26, 23, 0.4)',
  },
  dark: {
    '--bg-base': '#141311',
    '--bg-surface': '#1C1B18',
    '--bg-subtle': '#26241F',
    '--text-primary': '#F2EFE8',
    '--text-secondary': '#CFC9BD',
    '--text-muted': '#9C968A',
    '--accent-primary': '#FFDA08',
    '--text-on-accent': '#1C1A17',
    '--accent-primary-text': '#FFE45C',
    '--accent-primary-strong': '#FFE680',
    '--accent-primary-soft': '#3A3410',
    '--accent-secondary': '#8FA6FF',
    '--accent-secondary-strong': '#B0C0FF',
    '--accent-secondary-soft': '#1E2442',
    '--accent-secondary-text': '#A9BBFF',
    '--text-on-secondary': '#141311',
    '--accent-tertiary-text': '#B39CFF',
    '--accent-tertiary-soft': '#2A2140',
    '--border-default': '#2E2C27',
    '--border-strong': '#45423B',
    '--focus-ring': '#FFE45C',
    '--state-error': '#F07171',
    '--state-error-soft': '#3A1E1E',
    '--state-success': '#4CC38A',
    '--state-success-soft': '#18322A',
    '--state-warning': '#FFB45C',
    '--state-warning-soft': '#3A2A12',
    '--state-info': '#A9BBFF',
    '--state-info-soft': '#1E2442',
    '--chart-mark': '#FFDA08',
    '--overlay': 'rgba(0, 0, 0, 0.6)',
  },
};

/** Base tokens for a scheme with the client's accent colours applied. */
export function themeTokens(scheme: Scheme, accent: AccentColours): ThemeTokens {
  return {
    ...BASE_TOKENS[scheme],
    '--accent-primary': accent.primary,
    '--accent-primary-strong': accent.primaryStrong,
    '--accent-primary-soft': accent.primarySoft,
    '--accent-primary-text': accent.primaryText,
    '--focus-ring': accent.primaryText,
    '--text-on-accent': accent.onAccent,
    ...(accent.secondary
      ? {
          '--accent-secondary': accent.secondary.main,
          '--accent-secondary-strong': accent.secondary.strong,
          '--accent-secondary-soft': accent.secondary.soft,
          '--accent-secondary-text': accent.secondary.text,
          '--text-on-secondary': accent.secondary.onMain,
        }
      : {}),
  };
}
