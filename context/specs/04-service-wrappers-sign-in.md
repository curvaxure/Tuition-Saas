# Unit 04: Service wrappers + sign in

## Goal

One Supabase client for the whole app, an auth service that keeps the
session safely on the device, one error type for every failure, i18n
with `en.json`, and a sign-in screen (client logo and name) that sends
each role to its home. Sign out from every role home.

## Design

- **Login address.** Supabase Auth needs an email, so `loginEmail()`
  builds `{username}@login.{appDomain}`: trimmed and lower-cased, so
  `PUNE26001`, `pune26001` and ` Priya.Kulkarni26 ` all work.
  `appDomain` is a new required field in each client's config (`demo`:
  `tuition.test`; template: `changeme.in`), checked at start-up.
- **Session storage.**
  - Native (`sessionStorage.ts`): the session is AES-encrypted in
    AsyncStorage, and the 256-bit key sits in SecureStore. This is
    Supabase's documented pattern; SecureStore alone has a size limit
    of about 2 KB, and a session is bigger than that. Tokens refresh
    only while the app is in the foreground (`AppState`).
  - Web (`sessionStorage.web.ts`): Supabase's default localStorage.
    A browser has no safer store that is reachable from JavaScript.
- **`supabaseClient.ts`.** Typed with the generated `Database`, and
  `detectSessionInUrl` is off. It reads `EXPO_PUBLIC_SUPABASE_URL` and
  `EXPO_PUBLIC_SUPABASE_ANON_KEY`, which hold the publishable key (safe
  to ship), and throws a clear error if either is missing. No secret
  key is ever in the app.
- **`AppError`** (`src/lib/errors.ts`). Codes:
  - `network`, `not_allowed`, `not_found`, `validation`, `conflict`,
    `unknown`;
  - added for sign-in: `invalid_credentials`, `rate_limited`,
    `account_inactive`.

  `toAppError()` maps Postgres and PostgREST codes (42501, PGRST116,
  23505, 23503, 23514, 23502, 22P02), Supabase Auth error codes, HTTP
  429 and fetch failures. Each code has one message key in `en.json`.
- **`authService.signIn`.**
  1. Sign in with password.
  2. Load the user's own profile through `api.getMyProfile`. RLS hides
     the profile of a deactivated or deleted account, so no row means
     `account_inactive`.
  3. If loading the profile fails, sign out locally and rethrow, so no
     half-signed-in state is left behind.

  `signOut` uses `scope: 'local'`: it ends this device only, and leaves
  a sibling's or another device's session alone.
- **`SessionProvider` + `useSession()`.** States: `loading`,
  `signedOut`, `signedIn` (with the profile), and `error` (with a retry
  button). It listens to Supabase auth changes; when the session is
  gone, the state goes back to `signedOut`.
- **Routing.**
  - `/` sends each person to their home by role: Student `/student`,
    Teacher `/teacher`, Admin and SuperAdmin `/staff` (`roleHome.ts`).
  - Each role folder's layout wraps its stack in `RequireSection`.
    Signed out goes to `/sign-in`; a wrong role goes to that person's
    own home.
  - This is a basic guard only. Unit 05 adds the full gate:
    `must_change_password`, consent, and `my_gate_ok()` in RLS.
- **Sign-in screen** (`src/features/auth/SignInScreen.tsx`):
  - shows the client logo (`@client/logo.png`) and the app name (from
    `expo-constants`);
  - has a Username field (hint "Admission number or staff code") and a
    Password field;
  - form built with react-hook-form and zod;
  - errors appear inline under the button;
  - at tablet width and wider, the form becomes a card at most 400 px
    wide (`max-w-form`).

  No "Forgot password" link yet, because the `request-reset` function
  is not in any unit so far (open question below).
- **Client images.** Metro resolves `@client/<file>` to
  `clients/<CLIENT>/assets/<file>`, so each build bundles only its own
  client's logo. Jest maps `@client/` to the demo client.
- **i18n.** i18next and react-i18next, with one instance
  (`createInstance`) and `en.json` only. Keys are typed
  (`src/types/i18next.d.ts`), so a wrong key fails the typecheck. All
  UI-kit text moved from `src/lib/strings.ts` (deleted) to `en.json`.

## Implementation

- Installed with `npx expo install` or `npm i -E` at exact versions:
  - @supabase/supabase-js 2.120.0
  - expo-secure-store 58.0.4
  - @react-native-async-storage/async-storage 2.2.0
  - react-native-get-random-values 2.1.0
  - aes-js 3.1.2, plus @types/aes-js 3.1.4 (dev)
  - i18next 27.2.11 and react-i18next 18.0.3
  - react-hook-form 7.93.0, zod 4.6.7 and @hookform/resolvers 7.0.12
- `src/services/`: `supabaseClient.ts`, `sessionStorage.ts`,
  `sessionStorage.web.ts`, `authService.ts`, `api.ts`.
- `src/lib/`: `errors.ts`, `username.ts`, `i18n.ts`.
- `src/features/auth/`: `SessionProvider.tsx`, `roleHome.ts`,
  `RequireSection.tsx`, `SignInScreen.tsx`, `signInSchema.ts`,
  `SignOutButton.tsx`.
- `src/components/ui/Image.tsx`: expo-image styled with NativeWind
  classes.
- Routes: `app/_layout.tsx` (SessionProvider), `app/index.tsx`,
  `app/(auth)/sign-in.tsx`, and each role's `_layout.tsx` and
  `index.tsx`.
- Jest: `jest.setup.ts` loads i18n and mocks Reanimated with
  `test/reanimatedMock.js`.
- Tests:
  - `errors.test.ts`, `username.test.ts`, `roleHome.test.ts`;
  - `SignInScreen.test.tsx`: empty fields, a bad username, and a
    successful submit.

## Dependencies

Units 02 (UI kit) and 03 (schema, seed).

## Verify when done

- [x] `npm run check` passes (typecheck, lint, Prettier, 50 Jest tests,
      web export).
- [x] Android (Expo Go, emulator):
  - a wrong password shows "Wrong username or password.";
  - the Admin username typed in capitals signs in and lands on
    `/staff`;
  - the session survives an app restart;
  - sign out returns to sign-in;
  - `PUNE26001` lands on Student home;
  - dark mode follows the system.
- [x] Web (headless Edge at 375, 820 and 1440 px, light and dark):
  - no sideways scrolling, and the card layout shows from tablet width
    up;
  - sign in leads to `/staff`, and a reload keeps the session;
  - an Admin who opens `/student` is sent back to `/staff`;
  - sign out leads to `/sign-in`;
  - when signed out, `/staff` leads to `/sign-in`.
- [x] No secret key in app code or in `EXPO_PUBLIC_` variables; `.env`
      is git-ignored, and `.env.example` has placeholders only.
- [x] `architecture.md`, `ui-context.md`, `code-standards.md` and
      `progress-tracker.md` updated.

## Findings (2026-12-09)

- **Reanimated's own Jest mock breaks under 4.7**: it throws
  "setCSSEventHandler not available". It is replaced by a small
  hand-written mock in `test/reanimatedMock.js`.
- **React Native Testing Library 14 made `render` and `fireEvent`
  async.** Without `await`, tests fail with "overlapping act()" errors
  or cannot find labels. Added to `code-standards.md`.
- **Web dev warning** "React does not recognize the
  `importantForAccessibility` prop". First thought to come from a
  library; it came from our `Icon` component. Fixed in Unit 05 (see its
  findings).
- **Python on Windows writes CRLF line endings**, which Prettier
  rejects. Write files with `newline='\n'`; `.gitattributes` keeps the
  repository on LF.
- **Username formats changed during this unit** (owner, 2026-12-09).
  Students now use capitals (`PUNE26001`), and staff use
  `firstname.surnameYY`. This was done in migration `…1000`, and the
  app keeps working because sign-in lower-cases the login address.
- **Open: "Forgot password".** The design has a link that calls the
  `request-reset` Edge Function, but no unit builds that function.
  Proposed: add it to Unit 10 together with the other account
  functions.
