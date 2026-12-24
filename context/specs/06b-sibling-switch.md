# Unit 06b: Sibling account switch

## Goal

Brothers and sisters who share a parent's phone stay signed in together
and switch between them in one tap (architecture.md "Sibling account
switch", ui-context.md "Student: Switch child"). At most 4 children per
device (owner, 2026-12-10). Staff accounts sign in alone.

## Design

- **Top bar for students:** the avatar opens the account menu, which
  has "Add another child". Once a second child is signed in, the button
  shows the active child's initials and first name ("Ishaan"); the menu
  is titled "Switch child" and lists every child (the active one
  ticked), then "Add another child" (hidden at 4 children), Settings,
  Report a problem and "Sign out Ishaan".
- **Add another child** (`/add-child`): the sign-in card with the title
  "Add another child", the line "Sign in with the other child's username
  and password. Diya stays signed in on this device." and a Cancel
  button. A staff username is refused ("Only student accounts can be
  added here."). Wrong password: the usual message, nothing changes.
- **Switch:** one tap; toast "Now viewing Diya"; the cache and the
  branch/year scope are cleared and the app goes to the role home (or
  the new child's gate).
- **Sign out** signs out only the shown child (this device only); the
  next saved child becomes active. With one child it is the ordinary
  sign-out.
- **Not yet:** the class next to each name (students' classes arrive
  with enrolments in Unit 10) and unread counts, child-named push titles
  and "tap switches child" (Unit 12).
- **Settings and Report a problem** stay in the student's menu (the
  wireframe shows only the switch items, but the avatar menu they
  replace held these).

## Implementation

- `src/services/accountVault.ts`: the children who are **not** active,
  as `{ userId, username, fullName, accessToken, refreshToken }`, in
  `vaultStorage` (native: AES-encrypted in AsyncStorage with the key in
  SecureStore, like the session; web: localStorage, like the session).
  The active child stays in the Supabase client's own storage, so a
  saved child's tokens are never refreshed (rotated) while they wait.
- `authService`: `listOtherAccounts`, `addAccount`, `switchAccount`,
  `signOut` (returns the next child or null), `getSignedInUser` (if no
  child is active but some are saved, e.g. the app closed mid-switch,
  the first saved one is restored), `MAX_CHILDREN`.
  - Every swap first parks the current child in the vault, because a
    refresh that the server refuses inside `setSession` removes the
    stored session (auth-js 2.120). A failed swap restores the parked
    child.
  - A saved child whose sign-in has expired or been revoked is dropped;
    offline, they stay saved for another try.
  - Supabase fires SIGNED_OUT / SIGNED_IN for the session it lets go of
    during a swap; `onAuthChange` ignores events while swapping, so the
    app does not treat them as a sign-out.
- `SessionProvider`: `otherAccounts`, `addAccount`, `switchAccount`;
  every change of person clears the query cache and the scope store.
- `SignInScreen mode="addChild"`, route `app/(auth)/add-child.tsx`
  (signed-in student past the gates, below the limit).
- `src/features/shell/AccountSwitcher.tsx`, used by `TopBar` for
  students; `src/lib/names.ts` (`firstName`).
- Errors `students_only`, `too_many_accounts`; Supabase's
  `refresh_token_not_found` / `refresh_token_already_used` map to
  `session_expired`.
- Seed: PUNE26002 Diya Shah and PUNE26003 Ishaan Shah, past both gates
  (in-app consent from "Meera Shah, mother"); applied to staging with the
  owner's go-ahead (2026-12-10).

## Dependencies

Unit 06.

## Verify when done

- [x] Jest (8 tests, fake Supabase auth that revokes tokens and fires
      events like auth-js): add a child, switch back and forth with no
      sign-out event, wrong password keeps the child, staff refused and
      the child put back, limit of 4, sign out shows the next child, an
      expired saved child is dropped while the current one stays, a saved
      child is restored when none is active. `npm run check` passes (113
      tests).
- [x] Web (headless Edge, staging): Diya signs in, Add another child,
      wrong password and staff refused, Cancel, Ishaan added, switcher
      lists both, switch to Diya, reload keeps both, sign out Diya →
      Ishaan, sign out → sign-in. 375, 820 and 1440 px, light and dark,
      no sideways scroll.
- [x] Android (Expo Go): the same flow; both children survive a cold
      restart (encrypted storage); sign out one at a time.
- [ ] iOS: not tested (no device).
- [x] Context files updated.

## Findings (2026-12-10)

- **Menus and Selects on web lost their colours** (Unit 02 bug, seen in
  dark mode): a `Modal` is a portal on web, outside the root view that
  sets the colour tokens as CSS variables, so the sheet was transparent,
  the page was not dimmed and the text fell back to black. `Menu` now
  sets the tokens again (`useTheme().tokenStyle`). Any future Modal must
  do the same (code-standards).
- **Expo Go shows "a new version will only support SDK 59".** Testers
  who let Expo Go update can no longer open this SDK 58 app; they need a
  development build (EAS) or to keep the current Expo Go. Matters for
  the friends testing on iPhone.
- Expo Go's floating tools button covers the top-right avatar on
  Android; drag it aside when testing.
- Several tabs on the web (not tested; expected from how Supabase
  tells other tabs about auth events): a switch in one tab may show
  another tab as signed out until it is reloaded. Acceptable for now.
