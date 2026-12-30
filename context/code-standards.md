# Code Standards

## General

- Keep modules small and single-purpose; a screen file over ~250 lines
  is split into components.
- Fix root causes, do not layer workarounds or `setTimeout` fixes.
- Do not mix unrelated concerns in one component, route or migration.
- Business rules live in SQL (constraints, RLS, RPC functions) or Edge
  Functions, not in screens. Screens display and collect.
- Never branch on client identity. Client differences use feature flags
  (`useFeature('quizzes')` in the app, `feature_enabled('quizzes')` in
  SQL and functions) or `app_settings` values.
- No new dependency without a line in `progress-tracker.md` saying why.
  Prefer Expo SDK packages (`expo-*`) over community alternatives.
- All user-visible text goes through i18n keys (`t('fees.recordPayment')`).

## TypeScript

- `strict: true` everywhere, including Edge Functions.
- No `any`. Use `unknown` and narrow, or explicit interfaces.
- Database types come only from the generated `src/types/database.types.ts`;
  derive row types from it (`Tables<'students'>`), do not redeclare.
- Validate unknown input at boundaries with zod: form input, route
  params, Edge Function bodies, data read from AsyncStorage.
- Money is `number` of paise in code (integer), formatted only at the
  edge with `formatMoney()`. Never use floats for money maths.
- Dates: store and pass ISO strings / `Date`; format only with helpers in
  `src/lib/dates.ts` (Asia/Kolkata).
- Named exports only, except Expo Router route files (default export).

## Expo and React Native

- Route files in `app/` are thin: guard, layout, and render one screen
  component from `src/features/*`.
- Data access only through TanStack Query hooks in the feature's
  `queries.ts` / `mutations.ts`, which call `src/services/api.ts`. No
  direct Supabase calls in components.
- Query keys are built by a key factory per feature
  (`feesKeys.dues(branchId, yearId)`); every key includes branch and
  year when the data is scoped by them.
- After a mutation, invalidate the exact keys affected; do not
  invalidate everything.
- Import `useMutation` from `@/lib/useMutation`, never from TanStack
  (ESLint refuses it): it ignores a repeat call with the same variables
  while the first is running, so a double press never saves twice.
  `Button` also holds while an async `onPress` runs (2026-12-30).
- Text fields in zod schemas use `cleanString()` from `@/lib/text`
  instead of `z.string().trim()`: it also drops zero-width and other
  invisible characters, so a blank-looking name fails `.min(1)`. Edge
  Functions use the copy in `supabase/functions/_shared/text.ts`.
- Office staff actions follow the level of their own permission
  (`useStaffRights('setup')`, `levelRights()`): View reads, Edit adds and
  changes, Full also deletes and deactivates. Do not gate a new action on
  an old switch (`permissions.includes('academics')`), which any of five
  permissions turns on.
- Forms use react-hook-form with a zod resolver; the schema lives in the
  feature's `schema.ts` and is shared with the Edge Function when there
  is one (copied into `supabase/functions/_shared/schemas/` by a script,
  not hand-edited in two places).
- Use `FlashList` for any list that can exceed ~30 rows.
- Platform differences go in `.web.tsx` / `.native.tsx` files, not
  `Platform.OS` checks scattered through components. Layout differences
  use the `useBreakpoint()` hook and the `tablet:` / `desktop:`
  breakpoints. Every screen works at phone, tablet and desktop widths;
  no fixed widths that break on a 360 px phone.
- Every route group exports an `ErrorBoundary`.
- Client images (logo) are imported as `@client/<file>`; Metro maps it
  to `clients/<CLIENT>/assets/<file>`, so a build holds only its own
  client's images.
- Use `expo-image` (through `src/components/ui/Image`) for images, `expo-secure-store` for secrets,
  `expo-notifications` for push, `Linking` for meeting and YouTube links.
- No inline anonymous components inside render; memoise list rows.

- All user-facing text comes from `locales/en.json` through
  `useTranslation()`; keys are typed, so a missing key fails typecheck.
- New RLS policies use `my_role()`, `my_branches()` and `has_perm()`,
  which are already gated by the first-login gates. Use
  `my_account_role()` only for data the gate screens themselves need.
- Auth and gate screens use `AuthScreenLayout`; every full-screen
  layout keeps clear of the status bar (safe-area insets).
- Server data is read with TanStack Query (`src/lib/queryClient.ts`);
  the cache is cleared on sign-out.
- Tests: `render` and `fireEvent` from RNTL 14 are async; always
  `await` them. Reanimated is mocked by `test/reanimatedMock.js`
  (loaded in `jest.setup.ts`); extend that mock rather than importing
  the library's own mock, which throws under Reanimated 4.7. Safe-area
  insets use the library's own Jest mock (also in `jest.setup.ts`).
- Icons and decorative views hide from screen readers with `aria-hidden`
  on a `View`, never with the native-only accessibility props (they
  leak into the web DOM).
- Accessibility state uses `aria-*` props (`aria-selected`,
  `aria-checked`, `aria-expanded`, `aria-disabled`, `aria-busy`), never
  `accessibilityState`: react-native-web ignores it except `disabled`.
  Tests check state with RNTL matchers (`toBeChecked`, `toBeDisabled`,
  `toBeBusy`).
- Phone vs wide layout comes from `useBreakpoint()` (phone < 768,
  tablet < 1200, desktop). Client state that outlives a screen lives in
  a Zustand store in `src/stores/` (scope: branch and year, reset on
  sign-out; theme preference, persisted in AsyncStorage). Server data
  never goes in a store.
- Never read a local `file://` URI with `fetch` on Android: it answers
  "File not found" as if it were the file. Local bytes go through
  `src/services/fileTransfer.ts` (expo-file-system; web version in
  `fileTransfer.web.ts`).
- Open the app on the emulator through a forwarded port:
  `adb reverse tcp:8081 tcp:8081`, then `exp://127.0.0.1:8081`. Through
  `exp://10.0.2.2:8081` Expo Go often fails with a Hermes "expected"
  error on the 17 MB dev bundle.
- After a style change on Android, cold-restart Expo Go before judging
  it; hot reload sometimes keeps old styles.

- No fonts, scripts, images or styles loaded from third-party servers
  (Google Fonts, CDNs): everything is bundled and served from our own
  origin, so no user's IP address or device details reach another
  company (DPDP). Fonts come from the `@expo-google-fonts` packages,
  which ship the font files.

## Styling

- Never pass a style array (`style={[...]}`, `contentContainerStyle={[...]}`)
  to a component that also takes a className: NativeWind on web pushes the
  class names into the array, the React Compiler keeps the array between
  renders, and old classes pile up (a selected menu item kept its old text
  colour, 2026-12-30). Pass one object, or `StyleSheet.flatten([...])`. ESLint
  (`no-restricted-syntax`) refuses an array literal there.

- NativeWind classes using the tokens in `ui-context.md` only
  (`bg-surface`, `text-muted`, `border-default`). No hex values, no
  arbitrary values like `p-[13px]`.
- Radius only from the scale in `ui-context.md`.
- Spacing only from the 4-point scale.
- Status colours come from the `StatusLabel` mapping; never pick a colour
  for a status by hand.
- Minimum touch target 48 dp; icon buttons need `accessibilityLabel`.
- Test every new screen at 360 px wide and at 1280 px wide, in the
  light and dark themes, and with long text (layouts must not break when a language is added).

## Edge Functions (the API layer)

- One function per action, named as a verb: `create-account`,
  `record-payment`, `reverse-payment`, `transfer-person`,
  `promote-class`, `sign-file-url`, `request-reset`,
  `dispatch-notifications`, `export-report`.
- Order inside every function: parse and validate input (zod) → verify
  JWT and load caller (role, branches, permissions) → check permission
  for this branch → run the change in one SQL transaction (call an RPC
  function) → write audit → enqueue notifications → return.
- Response shape is always
  `{ ok: true, data }` or `{ ok: false, error: { code, message } }`
  with codes `validation`, `not_allowed`, `not_found`, `conflict`,
  `internal`. HTTP status matches (400, 403, 404, 409, 500).
  `storage_failed` (502, 2026-12-30) is for R2 answering an error or
  not answering when a function stores or checks a file: use
  `putObject()` / `storageFailed()` from `_shared/r2.ts`, which log the
  operation, R2's status and its error code, never the key or link. The
  app shows "The file couldn't be saved" for it, never "no access".
- **Deletes** (owner, 2026-12-29): a delete that sends nothing back
  answers 204 No Content with no body; 200 is only for a delete that
  returns a JSON confirmation or data (`delete-my-account`,
  `close-centre`). Delete functions called through the API return `void`,
  so PostgREST answers 204. A missing or out-of-reach item raises 42501
  (403, "Not allowed"), never `no_data_found` (PostgREST answers that with
  500), so the answer never says whether it exists. A direct table delete
  asks for the count and treats 0 rows as `not_allowed`. pgTAP 92 checks
  the database side. The lecture helpers (`lecture_for_change`,
  `lecture_for_substitute`) follow the same rule, so cancel, reschedule,
  restore and set substitute also answer 403 for a missing lecture. Two
  "nothing to do" answers keep their own wording as a check violation
  with a hint (400): `no_substitute` (remove a substitute that isn't
  there) and `nothing_to_undo` (undo a deletion that isn't scheduled).
- Functions are idempotent where retried (payments take a client-
  generated `request_id`, unique in the table).
- Shared helpers live in `supabase/functions/_shared/`. No secrets in
  logs; log ids, not names or phone numbers.
- Read every secret and environment value through `secret()` in
  `_shared/env.ts` (or pass `secret` to `bucketFromEnv`, `mailerFromEnv`,
  `keysFromEnv`), never `Deno.env.get` directly: it trims the spaces and
  line breaks a pasted secret can carry (R2 refused a 33-character access
  key, 2026-12-30) and treats a blank value as not set.

## Database and Storage

- Every schema change is a new migration file in
  `supabase/migrations/`; never edit an applied migration. Regenerate
  types in the same change.
- Every new table: `enable row level security`, policies for each role,
  audit trigger, `branch_id` (and `academic_year_id` if year-scoped),
  indexes on foreign keys and on `(branch_id, academic_year_id)`.
- Write policies for branch data use `can_act('<switch>', branch_id)`;
  staff reads use `is_staff_of(branch_id)`.
- Year-scoped tables get the `guard_past_year()` trigger. BEFORE
  triggers are named `<table>_10_…` (fill scope), `_20_…` (checks),
  `_30_past_year`, because Postgres runs them in name order.
- A `Modal` renders outside the themed root view on web (a portal):
  wrap its content in a View with `useTheme().tokenStyle`, as `Menu`
  does, or every colour token is missing.
- A route folder with its own `_layout` Stack (e.g.
  `app/staff/students/`) exports
  `unstable_settings = { anchor: 'index' }` (`initialRouteName` before SDK 58); without it native
  opens whichever screen comes first when the tab is tapped.
- Tests make their `QueryClient` with `gcTime: Infinity` (queries and
  mutations); the default 5-minute cache timers keep a single-file Jest
  run from exiting.
- Edge Functions (`supabase/functions/<name>/index.ts`) use the
  service role only for Supabase Auth admin calls; all table writes go
  through SQL functions called with the caller's token. Shared code in
  `_shared/`; `npm run typecheck:functions` checks them.
- Changes that touch several rows (several branches or batches) go
  through one database function (security invoker), so they apply
  everywhere or nowhere.
- Calendar dates travel as "YYYY-MM-DD" strings and are formatted with
  `src/lib/dates.ts` (UTC), never through `new Date(…)` in local time.
- Rows that hang off a parent (batch) copy its `branch_id` /
  `academic_year_id` in a trigger instead of trusting the app.
- Every new table gets pgTAP tests for allowed and denied access per role.
- Dry-run a new migration with its test file (one rolled-back run of
  `db-test.mjs`) before `db:push`; applied migrations are never edited.
  Tests create their own fixtures and never rely on seed data.
- Every new table states its grants in its migration (new Supabase
  projects grant nothing by default): `anon` nothing, `authenticated`
  `select` plus only the writes a policy allows, `service_role` what the
  Edge Functions need. The audit log is never writable.
- Names: tables plural snake_case (`fee_installments`), columns
  snake_case, foreign keys `<thing>_id`, booleans `is_`/`has_`,
  timestamps `_at`.
- Use `check` constraints and enums (Postgres `text` + check, easier to
  migrate than `enum` types) for statuses.
- Metadata belongs in the database; files belong in R2 with only the key
  stored. Never store base64 files in Postgres.
- Migrations must be backward compatible with app versions still in
  use (expand first, contract in a later release). They run on every
  client database, so never write data fixes that assume one client's
  data; seed client-specific data through the app or the onboarding
  script.
- Soft delete with `deleted_at`; policies hide deleted rows.
  Anonymisation is done by a function, never by hand.

## File Organization

- `app/` — routes and layouts only
- `src/features/<feature>/` — screens, components, `queries.ts`,
  `mutations.ts`, `schema.ts`, `keys.ts`, `index.ts`
- `src/components/ui/` — design-system primitives
- `src/components/` — shared composite components (shell, tables)
- `src/services/` — Supabase, auth, file, realtime, notification wrappers
- `src/lib/` — pure helpers (money, dates, permissions, errors, i18n)
- `src/stores/` — Zustand stores
- `src/types/` — generated DB types and shared domain types
- `locales/` — translation JSON files (`en.json` only for now)
- `clients/<client-id>/` — white-label config and assets per client
- `supabase/migrations/`, `supabase/functions/`, `supabase/tests/`,
  `supabase/seed.sql`
- `e2e/` — Maestro flows
- `context/` — project docs and specs

## Git

- Branch per unit: `feat/NN-short-name`; fixes `fix/short-name`.
- Conventional commit messages (`feat:`, `fix:`, `chore:`, `docs:`,
  `test:`, `db:`).
- `main` is always deployable to staging.
