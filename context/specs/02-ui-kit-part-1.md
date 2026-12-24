# Unit 02: UI kit, part 1

## Goal

The first design-system primitives in `src/components/ui/`, working in the
light and dark themes on web and Android, with the fonts and icons from
`ui-context.md`, plus a hidden `/dev/ui` gallery screen to check them.

## Design

- **Themes.** Tailwind `darkMode: 'class'`; dark token values in
  `global.css` under `.dark:root`. The app follows the system setting by
  default (`colorScheme` from NativeWind). A user choice (System / Light /
  Dark) is stored and offered in Settings in Unit 06; this unit only
  exposes `setThemePreference()` and the gallery's toggle.
- **Client accent in dark mode.** `ClientConfig.accent` gets a `dark`
  set (`primaryText`, `primaryStrong`, `primarySoft`), because the dark
  theme uses lighter accent text and a darker tint. The root applies the
  set that matches the active scheme.
- **Fonts.** Inter (400, 500, 600, 700) and JetBrains Mono (400) from
  `@expo-google-fonts/*`, loaded with `expo-font`; the splash screen stays
  until they load. Tailwind `fontFamily` keys `sans`, `medium`,
  `semibold`, `bold`, `mono` map to those families; `fontWeight`
  utilities are removed (custom fonts need a family per weight on native).
- **Icons.** `lucide-react-native` (+ `react-native-svg`). One `Icon`
  wrapper takes the icon and a size (16, 20, 24) and is coloured with
  token text classes (`text-muted`) through NativeWind's `cssInterop`.
- **Strings.** Component text (status words, "Show password", "Try
  again") comes from `locales/en.json` through `src/lib/strings.ts`,
  until i18next replaces it in Unit 04.

## Implementation

Components (typed props, tokens only, `disabled` / `loading` /
accessibility props where they apply):

| Component | Notes |
| --- | --- |
| `Text`, `Heading` | Variants: display, title, heading, body, bodyStrong, small, caption. Tones: primary, secondary, muted, accent, error, success, warning, onAccent. `numeric` = tabular figures, `mono` = JetBrains Mono. |
| `Button` | primary, secondary, ghost, danger; md (48) and lg (56); icon left; loading; full width option. |
| `IconButton` | 48 × 48 hit area, `accessibilityLabel` required. |
| `TextField` | Label, hint, error, focus ring; `PasswordField` adds show/hide. |
| `Card`, `ListItem` | Card: hairline border, 16 radius, 16 padding, optional press. ListItem: 56 min height, icon, title, subtitle, right slot. |
| `Badge` | Counts only, "99+" cap. |
| `StatusLabel` | Style B: 16 px icon + 14 px semibold word, colour and icon from one mapping (ui-context table). |
| `Banner` | offline, info, warning. |
| `Skeleton` | Pulsing subtle block. |
| `EmptyState`, `ErrorState` | Icon + one line + one action; ErrorState has "Try again" and a not-allowed variant. |
| `Toast` | `ToastProvider` + `useToast().show()`; floating, shadow, auto-hide 3 s, announced to screen readers. |

Gallery: `app/dev/ui.tsx` → `src/features/dev/UiGalleryScreen.tsx`,
available only in development builds (`__DEV__`), with a light/dark
toggle.

## Dependencies

New: `lucide-react-native`, `react-native-svg`, `@expo-google-fonts/inter`,
`@expo-google-fonts/jetbrains-mono` (latest stable, through
`npx expo install`). Depends on Unit 01.

## Verify when done

- [x] `npm run check` passes; unit tests for StatusLabel mapping, Badge
      cap, Button press/disabled/loading, PasswordField toggle (16 tests).
- [x] Gallery renders every component in light and dark on Android
      (Expo Go 58.0.6, emulator `Tuition_API_36`, screenshots checked).
      Web: export builds and `/dev/ui` serves (HTTP 200, token CSS
      present); a visual check in a browser is still to do (the Chrome
      extension was not connected).
- [x] No hex colours, arbitrary values or hard-coded strings in
      `src/components/ui/` (grep clean).
- [x] Icon buttons have accessibility labels; touch targets ≥ 48.
- [x] `ui-context.md` and `progress-tracker.md` updated.

## Findings (2026-12-09)

- **Token source moved to `src/theme/tokens.ts`.** NativeWind 4.2 has no
  `placeholderClassName`, and icon, spinner and placeholder colours are
  props, not classes. So the hex values live once in `tokens.ts`;
  `ThemeProvider` applies them with `vars()` for the active scheme and
  client accent, and `useTheme().colors` gives them to props.
  `global.css` keeps only the `@tailwind` directives. This replaces the
  "dark values in `global.css` under `.dark:root`" plan above.
- **Class overrides are unreliable without tailwind-merge.** `p-0` on a
  Card did not beat its `p-4`; a centred EmptyState button stayed left.
  Variations are props instead: `Card padded={false}`,
  `Button align="center"`.
- **Spacing 14 = 56 px** added for the lg button and ListItem height.
- **StatusLabel gap is 4 px** (the 4-pt scale has no 6).
- **`userInterfaceStyle: 'automatic'`** in `app.config.ts`, so "System"
  follows the phone's dark mode on native.
- **Tests:** RNTL 14 `render` is async (await it). Jest cannot load
  lucide's `.mjs` build, so `moduleNameMapper` points
  `lucide-react-native` to its CJS build.
- **TextField** uses React 19's `ref` prop, not `forwardRef`.
- **Versions pinned:** lucide-react-native 1.89.0, react-native-svg
  15.16.0, @expo-google-fonts/inter 0.4.2, @expo-google-fonts/jetbrains-mono
  0.4.1.
