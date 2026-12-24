# Unit 06: App shell

## Goal

Give every role the frame its screens live in: bottom tabs on phones,
a side menu on tablets and desktops, a top bar with the notification
bell and account menu, the branch and year pickers for staff, and a
Settings page with the theme choice. Pages built in later units are
placeholders ("This screen is built in a later unit.").

## Design

- **Breakpoints** (`useBreakpoint`): phone < 768 px, tablet < 1200 px,
  desktop ≥ 1200 px. Phone = bottom tabs; tablet and desktop = side
  menu (240 px, can collapse to 72 px icons). Content is capped at
  `max-w-content` (1200 px).
- **Menus per role** (`navConfig.ts`, from ui-context.md):
  - Student: Home, Timetable, Classroom, Announcements, Me.
  - Teacher: Home, Timetable, Classes, Announcements, Me.
  - Staff (Admin and SuperAdmin): Dashboard, Students, Teachers,
    Timetable, Attendance, Leave requests, Fees, Content,
    Announcements, Setup, Audit log, Reports, and for SuperAdmin only a
    "Super" group (Branches, People, Admins, Transfers, Years, Boards,
    Consent requests). Consent requests also shows for Admins with the
    Accounts switch (Unit 40).
  - Phone tabs for staff: Dashboard, Students, Teachers, Timetable,
    More. More lists the rest and shows as active on those pages.
  - Admin items hidden by a switched-off permission (guess, open
    question): Fees needs `fees`, Announcements needs `announcements`,
    Setup needs `academics`. SuperAdmin has every permission.
- **Routes.** One folder per role (`/student`, `/teacher`, `/staff`)
  with a layout that checks the gate and section (`RequireSection`) and
  renders `AppShell`. A route the user may not see redirects to the
  section's home. Shared pages outside the sections: `/settings`,
  `/notifications`, `/report-problem` (shown with a back button).
- **Top bar.** Page title (back button on pushed pages), bell →
  `/notifications` (placeholder until Unit 12), avatar with the
  initials opening the account menu: Settings, Report a problem, Sign
  out.
- **Scope pickers** (staff only; wide screens in the top bar, phones in
  a row under it):
  - SuperAdmin: branch Select with "All branches".
  - Admin: their branch as a fixed chip (one branch per Admin).
  - Everyone on staff: academic year Select, current year marked
    "(current)". A past year shows a warning banner ("Past year: read
    only.").
  - Stored in a Zustand store (`src/stores/scope.ts`), reset on sign-out.
- **Settings.** Theme: System / Light / Dark (radio), stored on the
  device (Zustand + AsyncStorage) and applied on start. Notification
  settings come with Unit 12.
- **New UI kit pieces:** `Avatar` (initials), `Menu` (bottom sheet on
  phones, dropdown under the button on wide screens, dims the page with
  `bg-overlay`), `Select` (button that opens a `Menu` of radio items).

## Implementation

- `src/lib/useBreakpoint.ts`; `src/stores/scope.ts`,
  `src/stores/themePreference.ts`.
- `src/features/shell/`: `navConfig`, `AppShell`, `TopBar`, `SideNav`,
  `BottomTabBar`, `NavButton`, `ScopePickers`, `OverflowList`,
  `MoreScreen` (+ `MeScreen`), `ComingSoon`, `StandaloneScreen`,
  `queries` (`useBranches`, `useAcademicYears`), `useActiveYear`.
- `src/features/settings/SettingsScreen.tsx`.
- `api.ts`: `MyProfile.permissions` (from `admin_permissions`),
  `listBranches()`, `listAcademicYears()`, `ADMIN_PERMISSIONS`.
- Tokens: `--overlay`; Tailwind `bg-overlay`, `max-w-content`.
- `ThemeProvider` also sets Expo Router's navigation theme from the
  tokens.
- Accessibility state moved to `aria-*` props in every UI kit component
  (see findings).
- Removed: `PlaceholderScreen`, `SignOutButton`.
- Dependency: zustand 5.1.0.

## Dependencies

Unit 05.

## Verify when done

- [x] `npm run check` passes (89 Jest tests: nav lists per role and
      permission, overflow, active item, breakpoints, Menu and Select).
- [x] Web (headless Edge, staging accounts): Admin, SuperAdmin and
      Teacher menus correct; phone tabs and More; More active on
      overflow pages; a blocked route (`/staff/super/branches` as Admin)
      redirects; branch picker changes scope; Settings → Dark survives a
      reload; account menu opens and signs out; no sideways scroll at
      375, 820 and 1440 px in light and dark; no console errors.
- [x] Android (Expo Go, emulator): Admin shell, tabs, active pill, More
      list, scope row.
- [ ] iOS: not tested (no device); friends with iPhones test before the
      first iOS release.
- [x] Context files updated.

## Findings (2026-12-09)

- **react-native-web ignores `accessibilityState`** (except
  `disabled`), so selected tabs, checked boxes and expanded sections
  were not announced on web. Every component now uses `aria-selected`,
  `aria-checked`, `aria-expanded`, `aria-disabled`, `aria-busy`, which
  work on native too. Tests use RNTL's `toBeChecked`, `toBeDisabled`,
  `toBeBusy`.
- **Expo Router headless tabs (`expo-router/ui`):** `Tabs` ignores
  `className` (layout must use `style`); `TabTrigger asChild` passes
  `style={{ flexDirection: 'row' }}` and `isFocused` to the child, so
  `NavButton` drops both. The real `TabList` is hidden and our own bars
  call `router` through `TabTrigger`s.
- **The navigator paints screens grey** with its default theme;
  `ThemeProvider` now passes token colours to the navigation theme.
- **`min-h-11` does not exist** in our spacing scale (0, px, 1–6, 8,
  10, 12, 14); rows use `min-h-12`.
- **Black-with-opacity classes** (`bg-black/40`) do not exist in the
  token-only config; the dim layer is the `--overlay` token.
- **Hot reload on Android sometimes keeps old styles.** The tab pill
  looked square across several edits; a cold restart of Expo Go showed
  the rounded pill. Restart the app before judging a style change on
  Android. The pill view also has `collapsable={false}` so Android never
  flattens it.
- **Expo Go's floating tools button covers the avatar** on Android, so
  the account menu was checked on web. Not an issue in real builds.
- **AsyncStorage needs a Jest mock** (loaded in `jest.setup.ts`).
