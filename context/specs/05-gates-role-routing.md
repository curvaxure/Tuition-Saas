# Unit 05: Gates and role routing

## Goal

On first sign-in (and after an Admin reset) everyone must set a new
password; students then need a parent's in-app consent to the current
privacy policy. Until both are done, the app shows only those screens
and the database returns no business data (invariant 8). After that,
each role lands on its own home.

## Design

- **Gate order** (ui-context.md, root guard): no session → `/sign-in`;
  `must_change_password` → `/change-password`; student without consent
  to the current policy → `/consent`; otherwise the role's home.
- **One source of truth: `my_gate()`** (SQL) returns
  `change_password`, `consent`, `ok`, or null for an unusable account.
  The app reads it with the profile (`api.getMyProfile` → `gate`), so
  routing and RLS can never disagree.
- **RLS gated by default.** `my_role()` now returns null until
  `my_gate_ok()`, so every policy built on `my_role()`, `my_branches()`
  or `has_perm()` denies a gated user, including policies added by later
  units. Only what the gate screens need uses `my_account_role()` (role
  ignoring gates): own profile, `app_settings`, `policy_versions`, own
  consents.
- **Password gate.** The app calls Supabase Auth `updateUser`. A trigger
  on `auth.users` (after update of `encrypted_password`) clears
  `must_change_password`, so the flag cannot be cleared without really
  changing the password. The Admin reset function (Unit 10) must set the
  flag back to true after it changes the password. 8 to 72 characters
  with letters and digits (owner, 2026-12-10; 72 is the bcrypt limit),
  checked in the form; Supabase rejects
  a reused password (`same_password`).
- **Consent.**
  - `policy_versions`: version number, title, sections (heading + body),
    published date, at most one `is_current`. Version 1 is inserted by the
    migration (same text for every client; `{centre}` is replaced by the
    client's name in the app). Draft text: a lawyer reviews it before the
    first client goes live. A new version = a migration that makes it
    current; every student is asked again at next sign-in.
  - `consents`: student, policy version, method (`app` or `paper`),
    parent name, relation (mother / father / guardian, guess), paper form
    number (paper only), device, `given_at`, `withdrawn_at`,
    `recorded_by`. One live row per student, version and method.
  - In-app consent only through `give_consent()` (security definer): the
    server sets student, method, time and recorder, and refuses it unless
    the user is at the consent gate and the version is current. Students
    cannot insert or change consent rows directly. Paper consent is
    written by `create-account` (Unit 10, service role).
  - Reads: own consents; SuperAdmin all. Admin access comes with
    enrolments (Unit 10).
- **Screens** (full screen, no navigation, same frame as sign-in:
  `AuthScreenLayout`, which also keeps content clear of the status bar):
  - Change password: new password + type again, "Save password", "Sign
    out".
  - Consent: policy title with the centre's name, version and date,
    expandable sections (first one open), parent / guardian name,
    relation (radio), "I am the parent or guardian and I agree"
    (checkbox), "I agree", "Sign out". "Contact the centre" (branch
    phone) is left out until a student's branch is known (Unit 10).
- **Data loading.** TanStack Query is added here (first screen that
  reads data): `src/lib/queryClient.ts` (retries only network and
  unknown errors, twice), `authKeys`, `useCurrentPolicy()`. The cache is
  cleared on sign-out.

## Implementation

- Migration `…1100_gates.sql`: tables, helpers (`my_account_role`,
  `my_gate`, `my_gate_ok`, new `my_role`), policies, grants,
  `give_consent()`, `clear_must_change_password()` trigger on
  `auth.users`, audit triggers, policy version 1.
- Tests: fixtures in files 01-04 now create users who passed the gates;
  new `05_gates.test.sql` (34 tests).
- App: `api.ts` (`gate`, `getCurrentPolicy`, `giveConsent`,
  `RELATIONS`), `authService.changePassword`, `SessionProvider.refresh`,
  `roleHome.startFor`, `RequireGate`, `RequireSection` (gate check),
  `AuthScreenLayout`, `ChangePasswordScreen`, `ConsentScreen`,
  `PolicySectionItem`, schemas, `queries.ts`, routes
  `app/(auth)/change-password.tsx` and `consent.tsx`.
- UI kit: `Checkbox`, `RadioGroup` (checked state = yellow fill with a
  dark tick, border always strong, for contrast).
- Errors: `same_password`, `weak_password`, `session_expired`.
- Dependency: @tanstack/react-query 5.108.7.

## Dependencies

Unit 04.

## Verify when done

- [x] `npm run db:test`: 5 files, 110 tests pass (34 new: gated users
      read only their profile, settings and policy; consent refused
      before the password change, for an old version, a bad relation,
      an empty name, twice, or by direct insert; a new policy version
      asks again; password change clears the flag, other login changes
      do not).
- [x] `npm run check` passes (70 Jest tests).
- [x] Web (headless Edge, `PUNE26001` on staging): sign-in →
      `/change-password`; `/student` refused while gated; short password
      message; new password → `/consent`; empty form shows all three
      messages; agree → `/student`; `/consent` afterwards → `/student`;
      no sideways scroll at 375, 820 and 1440 px in light and dark; no
      console errors. Stored row checked: method `app`, version 1, name,
      relation, server time.
- [x] Android (Expo Go, emulator): same flow; the session survives an
      app restart on the consent screen; sign-in in dark mode.
- [x] Staging test student reset to the seed state afterwards (owner
      approved, 2026-12-09).
- [x] Context files updated.

## Findings (2026-12-09)

- **The Unit 04 web warning was ours.** `Icon` passed the native-only
  `accessibilityElementsHidden` / `importantForAccessibility` props to
  the SVG, which on web reach the DOM. Icons (and `Skeleton`) now hide
  from screen readers with `aria-hidden` on a wrapping `View`, which
  works on every platform. Unit 04's finding is corrected.
- **Sign-in had no status-bar spacing.** It did not show because the
  content was short and centred; the longer consent screen ran under
  the status bar on Android. Fixed for all three screens with
  `AuthScreenLayout` (safe-area insets).
- **Gating `my_role()` itself** is safer than adding `my_gate_ok()` to
  every policy: no later policy can forget it.
- **Supabase allows triggers on `auth.users`** on hosted projects (the
  migration applied); tests can update `auth.users` directly to simulate
  a password change.
- **`supabase db query --remote` needs `--read-only` for reads** in
  agent mode; changes need `--yes` and the owner's approval.
- **react-native-web reports `Platform.Version` as `0.0.0`**, so the
  consent device is stored as plain `web` there.
- **`useSafeAreaInsets` needs the library's Jest mock**
  (`react-native-safe-area-context/jest/mock`), loaded in
  `jest.setup.ts`.
- The dev server started with `CI=1` does not regenerate typed routes or
  reload; restart it after adding routes.
