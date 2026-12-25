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
      // Dark tiles on the always-yellow sign-in panel (canvas W-SignIn .logo).
      'on-accent': v('text-on-accent'),
      // Canvas .btn.ink, .dot (bell count), .bar i (progress fill), .fchip.on,
      // .radio.on dot: the ink colour as a fill.
      ink: v('text-primary'),
      // Canvas .sw (switch track when off) and .grab (sheet handle): --line2.
      strong: v('border-strong'),
      // Canvas .card / .row hairlines drawn as a 1 px fill.
      line: v('border-default'),
      // M2: full usage bar (canvas .bar.warn).
      warning: v('state-warning'),
      // Canvas A-TeacherPerf "Homework graded" bar fill (#6B3FD1).
      accent3: v('accent-tertiary-text'),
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
      // Canvas .btn.ink, .dot, .toast, .fchip.on: white text on the ink fill.
      // Text and icons on bg-ink (shared names, contracts-ui-tokens.md).
      'on-ink': v('bg-base'),
      'on-ink-muted': v('border-strong'),
    },
    borderColor: {
      transparent: 'transparent',
      default: v('border-default'),
      error: v('state-error'),
      strong: v('border-strong'),
      // Outline on the ink band (Button inkOutline, shared name).
      'on-ink-muted': v('border-strong'),
      // Canvas: a focused field takes the ink colour.
      ink: v('text-primary'),
      focus: v('focus-ring'),
      // M2: tinted cards (canvas .card.ys, .card.danger, .card.subtle) keep
      // their border the colour of the card.
      'accent-soft': v('accent-primary-soft'),
      'error-soft': v('state-error-soft'),
      subtle: v('bg-subtle'),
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
      // Canvas stat tiles (parent Home): 34/38 extra bold.
      stat: ['34px', '38px'],
      // Canvas parent page title ("Hi, Meera", P-Home) and receipt amount
      // (P-Receipt): 24/30.
      'stat-sm': ['24px', '30px'],
      // Canvas .dot count badge: 11/18 bold.
      badge: ['11px', '18px'],
      // Shared tight body 15/20 (contracts-ui-tokens.md).
      'body-tight': ['15px', '20px'],
      // Canvas .btn.lg label: 16/20.
      'button-lg': ['16px', '20px'],
      // Sign-up code boxes (canvas .otp input): 24/30, spaced digits.
      otp: ['24px', '30px'],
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
      // Website: small text 14/20 (cards, hero mock rows), links 14/22
      // (header nav), footer links 14/30 (.foot a), brand and card titles
      // 18/24 (.logo, .feat h3), legal headings 19/26 (.legal h2), sign-up
      // panel lead 17/26 (.su-panel p).
      'site-small': ['14px', '20px'],
      'site-link': ['14px', '22px'],
      'site-foot': ['14px', '30px'],
      'site-title': ['18px', '24px'],
      'site-legal-h': ['19px', '26px'],
      'site-panel-lead': ['17px', '26px'],
      // Canvas web page title (.wtop h1) and phone home greetings: 24/30.
      page: ['24px', '30px'],
      // Canvas .btn.lg label and the web side-nav brand name: 16.
      lead: ['16px', '22px'],
      // Canvas .field label, .st (status), .btn.sm, .nav, .fchip, .link, .seg: 14/18.
      label: ['14px', '18px'],
      // Canvas .dot (badge count), .side .grp (side-nav group label) and the
      // six-tab bar (.tabs.t6 .tab): 11.
      micro: ['11px', '16px'],
      // M2 console and billing (design/canvas/W-P-*, Billing-*): page title
      // (.wtop h1) 24/30; card titles (.h2) 18/24.
      'page-title': ['24px', '30px'],
      'card-title': ['18px', '24px'],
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
      // Canvas .card gap, .toast gap, .sw knob inset.
      2.5: '10px',
      3: '12px',
      3.5: '14px',
      4: '16px',
      // Canvas .dot (badge) height, .tabs bottom padding, .sec gaps.
      4.5: '18px',
      5: '20px',
      // Canvas .radio and .sw knob: 22.
      5.5: '22px',
      6: '24px',
      // Canvas .sw track height: 28.
      7: '28px',
      8: '32px',
      // Canvas .fchip and small search chips: 36.
      9: '36px',
      10: '40px',
      // Canvas .icon-btn and .nav rows: 44.
      11: '44px',
      12: '48px',
      13: '52px',
      14: '56px',
      // Canvas auth and empty-state icon tiles: 64 and 96.
      16: '64px',
      // Canvas .avatar.lg: 72.
      18: '72px',
      24: '96px',
      // Canvas W-SignIn form column side padding: 120.
      30: '120px',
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
      // Canvas W-SignIn brand tile (.su-logo) radius 22.
      brand: '22px',
      '2xl': '16px',
      '3xl': '20px',
      // Canvas .check (checkbox): 7.
      check: '7px',
      // Canvas empty and error state tiles (96 x 96): 32.
      hero: '32px',
      full: '9999px',
    },
    extend: {
      // Canvas .eyebrow and table headers (.tbl th) letter spacing.
      // Canvas fields and the import drop zone use a 1.5 border (.field,
      // .drop).
      borderWidth: {
        1.5: '1.5px',
      },
      // Canvas .eyebrow and table headers, titles, display, website.
      letterSpacing: {
        normal: '0px',
        eyebrow: '0.6px',
        title: '-0.2px',
        display: '-0.4px',
        hero: '-1.2px',
        h2: '-0.6px',
        kicker: '0.8px',
        // Sign-up panel headline (.su-panel h1) and wizard card title (.wz h2).
        panel: '-0.8px',
        // Canvas W-SignIn panel headline: -1.
        brand: '-1px',
        tight: '-0.2px',
        // Sign-up code digits (canvas .otp input letter-spacing 10px).
        otp: '10px',
        // M2 console page title (.wtop h1).
        page: '-0.3px',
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
        // Canvas web search box (.wtop .search): 220.
        search: '220px',
        // Canvas W-Consent card: 640.
        panel: '640px',
        // Website and sign-up widths (canvas).
        site: '1180px',
        'site-intro': '860px',
        'site-narrow': '820px',
        'site-text': '680px',
        'site-legal': '1060px',
        signup: '440px',
        wizard: '640px',
        // Pricing and closing-band lead paragraphs (canvas max-width 640).
        'site-copy': '640px',
        // Chat (M4): message bubbles (canvas 276 px).
        bubble: '276px',
        // M2: dialogs (.dlg 440), plan-state pages (.state 520 / 640),
        // invoice page (.inv 760).
        dialog: '440px',
        notice: '520px',
        'state-page': '640px',
        invoice: '760px',
      },
      // Component sizes outside the spacing scale: avatars, image previews
      // (Unit 09: a logo thumbnail and a file preview), menus and columns.
      // A size not listed here silently does nothing.
      width: {
        // Canvas Auth-SignIn brand tile: 76.
        19: '76px',
        9: '36px',
        24: '96px',
        28: '112px',
        36: '144px',
        // Canvas .tab .pill: 56 (48 in a six-tab bar).
        14: '56px',
        // Canvas web side nav (.side): 248.
        side: '248px',
        64: '256px',
        72: '288px',
        thumb: '96px',
        preview: '160px',
        seg: '320px',
        // Done badges (sign up done, wizard done): canvas 72.
        18: '72px',
        'signup-panel': '520px',
        wizard: '248px',
        // Chat (M4): the chat list beside an open chat; a photo in a bubble.
        'chat-list': '360px',
        photo: '228px',
        // Canvas web detail column (W-P-Home `.md`).
        aside: '380px',
        // M2 console (W-P-*): side nav 248, side column (.md) 380, ticket
        // list 340, plan list 300, search 280, switch row 220.
        'console-nav': '248px',
        'console-side': '380px',
        'console-list': '340px',
        'plan-list': '300px',
        search: '280px',
        'switch-row': '220px',
        // M6 office: Compare with Month / Year (canvas A-Dashboard .seg 180,
        // W-A-Dashboard 200).
        compare: '200px',
      },
      height: {
        // Canvas Auth-SignIn yellow hero: 280.
        hero: '280px',
        9: '36px',
        13: '52px',
        18: '72px',
        19: '76px',
        // M2 overview chart (W-P-Dashboard .chart).
        chart: '180px',
        24: '96px',
        thumb: '96px',
        preview: '160px',
        photo: '152px',
      },
      minWidth: { 36: '144px', 48: '192px' },
      // M2: console nav rows (.snav a) 44.
      minHeight: { 11: '44px', 24: '96px' },
      // Menus and sheets cap their height (canvas .menu, .sheet).
      maxHeight: { menu: '70%', sheet: '90%' },
      // Web focus ring on fields (canvas .field:focus).
      boxShadow: { focus: '0 0 0 4px var(--accent-primary-soft)' },
      // M2: two cards to a row with a gap (usage bars, plan cards).
      flexBasis: { pair: '45%' },
      // M2: wide billing layout, main column twice the side (.md).
      flex: { 2: '2 2 0%' },
    },
  },
  plugins: [],
};
