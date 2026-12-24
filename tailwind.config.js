// Design tokens from context/ui-context.md. Components use these names only:
// no hex values or arbitrary values in class names. Token values live in
// src/theme/tokens.ts; ThemeProvider sets them as CSS variables for the active theme.
const v = (name) => `var(--${name})`;

/** @type {import('tailwindcss').Config} */
module.exports = {
  content: ['./app/**/*.{ts,tsx}', './src/**/*.{ts,tsx}'],
  presets: [require('nativewind/preset')],
  darkMode: 'class',
  theme: {
    colors: {
      transparent: 'transparent',
      current: 'currentColor',
    },
    backgroundColor: {
      transparent: 'transparent',
      base: v('bg-base'),
      surface: v('bg-surface'),
      subtle: v('bg-subtle'),
      accent: v('accent-primary'),
      'accent-strong': v('accent-primary-strong'),
      'accent-soft': v('accent-primary-soft'),
      accent2: v('accent-secondary'),
      'accent2-strong': v('accent-secondary-strong'),
      'accent2-soft': v('accent-secondary-soft'),
      'accent3-soft': v('accent-tertiary-soft'),
      'info-soft': v('state-info-soft'),
      error: v('state-error'),
      'error-soft': v('state-error-soft'),
      success: v('state-success'),
      'success-soft': v('state-success-soft'),
      'warning-soft': v('state-warning-soft'),
      overlay: v('overlay'),
      // Website dark band and sign-up side panel (canvas .band.ink): the ink
      // colour as a background (light in the dark theme, so text flips too).
      inverse: v('text-primary'),
    },
    textColor: {
      primary: v('text-primary'),
      secondary: v('text-secondary'),
      muted: v('text-muted'),
      'on-accent': v('text-on-accent'),
      accent: v('accent-primary-text'),
      accent2: v('accent-secondary-text'),
      'on-accent2': v('text-on-secondary'),
      accent3: v('accent-tertiary-text'),
      info: v('state-info'),
      error: v('state-error'),
      success: v('state-success'),
      warning: v('state-warning'),
      'on-inverse': v('bg-base'),
      'on-inverse-muted': v('border-strong'),
    },
    borderColor: {
      transparent: 'transparent',
      default: v('border-default'),
      error: v('state-error'),
      strong: v('border-strong'),
      muted: v('text-muted'),
      // Canvas: a focused field takes the ink colour.
      ink: v('text-primary'),
      focus: v('focus-ring'),
      accent: v('accent-primary'),
      accent2: v('accent-secondary'),
      surface: v('bg-surface'),
    },
    ringColor: {
      focus: v('focus-ring'),
    },
    // Type scale: size / line height, weight set per variant in the Text component.
    fontSize: {
      // Canvas type scale (design/canvas/shared.css): .display 28/34, auth
      // and onboarding headlines 26/32, section titles 17/22.
      hero: ['26px', '32px'],
      display: ['28px', '34px'],
      title: ['20px', '26px'],
      heading: ['17px', '22px'],
      body: ['15px', '22px'],
      small: ['13px', '18px'],
      caption: ['12px', '16px'],
      // Website (design/canvas/W-Site-*): clamp(34px,5vw,56px) and
      // clamp(26px,3.4vw,38px) are the -sm / full sizes per breakpoint.
      'site-hero': ['56px', '60px'],
      'site-hero-sm': ['36px', '40px'],
      'site-h2': ['38px', '44px'],
      'site-h2-sm': ['28px', '32px'],
      'site-lead': ['18px', '28px'],
      'site-body': ['16px', '26px'],
      'site-panel': ['40px', '46px'],
      plan: ['22px', '28px'],
      price: ['32px', '38px'],
    },
    // Custom fonts need one family per weight on native, so weight utilities are
    // replaced by family names: font-sans / font-medium / font-semibold / font-bold.
    fontFamily: {
      sans: ['Inter_400Regular'],
      medium: ['Inter_500Medium'],
      semibold: ['Inter_600SemiBold'],
      bold: ['Inter_700Bold'],
      extrabold: ['Inter_800ExtraBold'],
      mono: ['JetBrainsMono_400Regular'],
    },
    fontWeight: {},
    // 4-point spacing scale: 4, 8, 12, 16, 20, 24, 32, 40, 48; 56 only for row heights
    // and large buttons (ui-context.md).
    spacing: {
      0: '0px',
      px: '1px',
      0.5: '2px',
      1.5: '6px',
      1: '4px',
      2: '8px',
      3: '12px',
      3.5: '14px',
      4: '16px',
      5: '20px',
      6: '24px',
      8: '32px',
      10: '40px',
      12: '48px',
      14: '56px',
    },
    // Canvas radii: fields and buttons 14, small buttons and icon tiles 12,
    // cards 18, sheets 24 (design/canvas/shared.css).
    borderRadius: {
      none: '0px',
      md: '8px',
      lg: '12px',
      xl: '14px',
      card: '18px',
      sheet: '24px',
      '2xl': '16px',
      '3xl': '20px',
      full: '9999px',
    },
    extend: {
      letterSpacing: {
        normal: '0px',
        hero: '-1.2px',
        h2: '-0.6px',
        display: '-0.4px',
        kicker: '0.8px',
        eyebrow: '0.6px',
      },
      screens: {
        tablet: '768px',
        desktop: '1200px',
      },
      // Content widths from ui-context.md (e.g. the sign-in card).
      maxWidth: {
        form: '400px',
        // Lists people read top to bottom, e.g. the notification inbox.
        reading: '720px',
        content: '1200px',
        // Website and sign-up widths (canvas).
        site: '1180px',
        'site-intro': '860px',
        'site-narrow': '820px',
        'site-text': '680px',
        'site-legal': '1060px',
        signup: '440px',
        wizard: '640px',
      },
      // Component sizes outside the spacing scale: avatars, image previews
      // (Unit 09: a logo thumbnail and a file preview), menus and columns.
      // A size not listed here silently does nothing.
      width: {
        9: '36px',
        24: '96px',
        28: '112px',
        36: '144px',
        64: '256px',
        72: '288px',
        thumb: '96px',
        preview: '160px',
        seg: '320px',
        'signup-panel': '520px',
        wizard: '248px',
      },
      height: {
        9: '36px',
        13: '52px',
        19: '76px',
        24: '96px',
        thumb: '96px',
        preview: '160px',
      },
      minWidth: { 36: '144px', 48: '192px' },
      minHeight: { 24: '96px' },
    },
  },
  plugins: [],
};
