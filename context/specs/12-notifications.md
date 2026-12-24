# Unit 12: Email and notifications

## Goal

The backbone every later feature uses to tell people things: an in-app
inbox, an outbox that sends email (and push, once push is set up) with
retries, email through Resend, "Forgot password" by email link, and the
login details emailed at account creation.

Split (a migration before the code that uses it; push needs the owner):

- **12a (backend):** `notifications` (inbox), `notification_outbox`,
  `push_tokens`, `notification_settings`, `reset_requests`; `notify()`
  for later units; claim and finish functions for the dispatcher; the
  pg_cron job that wakes it; pgTAP tests.
- **12b (email):** `_shared/email.ts` (Resend), `dispatch-notifications`
  (email now; Expo push code ready, used once tokens exist),
  `request-reset` + "Forgot password" and "Set a new password" screens,
  login details emailed by `create-account`.
- **12c (screens):** inbox (bell in the top bar with unread count, list,
  mark read), notification setting (mute announcements).
- **12d (app side built 2026-12-15):** `pushService.ts` + `PushBridge`
  (root layout). After sign-in and the first-login steps the phone asks
  once for permission and saves its Expo token for that person
  (`register_push_token`; each sibling who has been active gets a row);
  sign-out removes it. A notification shows as a banner while the app is
  open; tapping it opens `data.screen` (only app paths), switching to the
  sibling it is for first; also when it opened the app from closed. The
  child's name is already in the title (dispatcher). Nothing happens on
  the web, in Expo Go on Android, on simulators, or without an EAS
  project id.
  **Owner steps before push works:** (1) Expo account; (2) `eas init`
  for the client and put the project id in `clients/<id>/config.ts`
  (`easProjectId`); (3) Android: a Firebase project and its FCM V1
  service account key uploaded in EAS credentials; iOS: an APNs key
  through EAS (needs the Apple developer account); (4) a development
  build (`eas build --profile development`) to test on a phone.
  Still later: web push (VAPID keys per client).

## Decisions (taken 2026-12-11 as the recommended options while the owner was away; change any of them)

- **Who gets what:** every notification goes to the inbox of one person.
  Email goes to staff's contact email, and for students to the parent
  email. A person without an email still gets the inbox.
- **Muting** (owner, 2026-12-10): a person can mute announcements (no
  push or email; the inbox still shows them). Fee receipts, leave
  decisions, login details and reset links cannot be muted.
- **Secrets never sit in the database:** the login details email (with
  the temporary password) and the reset link are sent straight from the
  Edge Function that makes them, not through the outbox. The outbox only
  holds ordinary messages.
- **Retries:** up to 5 tries, waiting 1, 5, 15 and 60 minutes between
  them; then the row is `failed` and kept for a week for checking.
- **Waking the dispatcher:** pg_cron runs `kick_dispatch()` every minute.
  It does nothing unless rows are due, then calls the function with
  pg_net. The function's URL and a shared secret are read from Supabase
  Vault (`dispatch_url`, `dispatch_secret`), so the migration is the same
  for every client; the onboarding script stores them per client.
- **Reset link:** `request-reset` takes a username and always answers
  the same ("if this account has an email, we sent a link"), so it does
  not reveal who exists. At most 3 requests per username an hour. The
  link opens `{APP_URL}/reset-password?token_hash=…` (Supabase recovery
  token, valid 1 hour); the app verifies it and asks for a new password
  (same rules as the forced change). `APP_URL` is an Edge Function
  secret; on staging it is `http://localhost:8081` until the staging web
  app has its own address.
- **Login details email** at account creation: username, temporary
  password, how to sign in; to the parent email (students) or contact
  email (staff) when there is one. If sending fails, the account is
  still made and the Admin still sees the password once.
- **Sender:** `EMAIL_FROM` secret ("App name <noreply@…>"); the display
  name is reused as the app name in the email text. Replies go to the
  branch's contact address once branches have an email (none yet).
- **Testing:** emails in tests go only to Resend's test inbox
  `delivered@resend.dev`, never to real people.

## Screens (12c), decisions taken 2026-12-11 as the recommended options

- **Inbox** (`/notifications`, every role): newest first, 30 at a time
  with "Show older"; unread rows have a yellow dot and a bold title;
  each row shows the time ("10:42 am" today, "9 Dec, 10:42 am" this
  year, "9 Dec 2025" before that). Tapping a row marks it read and, if
  its `data.screen` is a path inside the app, opens it (web addresses
  and `//host` paths are ignored). "Mark all as read" shows while
  anything is unread. Width `max-w-reading` (720 px).
- **Bell:** the unread count as a Badge on the bell, checked every
  minute while the app is open and after every read. Realtime is not
  used yet: a count once a minute is cheap and needs no extra setup;
  push (12d) is what makes delivery feel instant.
- **Settings → Notifications:** one switch, "Announcements by push and
  email", on by default. Off saves `mute_announcements`; the inbox still
  lists announcements. Saved per person (each child has their own).

## Tables (12a)

- `notifications`: user, branch (nullable), kind, title, body, data
  (jsonb, e.g. a screen to open), read_at, created_at. Each person reads
  and marks read only their own; nobody inserts directly.
- `notification_outbox`: notification, user, channel (`email` | `push`),
  status (`pending` | `sending` | `sent` | `failed`), attempts,
  next_attempt_at, last_error, sent_at. Service role only.
- `push_tokens`: user, token (unique), platform (`ios` | `android` |
  `web`), device name, last_seen_at. Own rows, through
  `register_push_token()` / `remove_push_token()`.
- `notification_settings`: user, mute_announcements.
- `reset_requests`: username, requested_at (rate limit; service role).

## Tests

- pgTAP: `notify()` writes the inbox row and outbox rows per channel
  (email only with an address; none when muted for announcements; push
  only with tokens), people see and mark read only their own, claim
  skips rows not yet due and locks them, retries back off, `failed`
  after 5, `register_push_token` moves a token to its new owner (shared
  phones), `kick_dispatch` without Vault secrets does nothing.
- Jest: email building (text and HTML escaped), reset input, the
  screens.
- Live (staging): reset link to a test account whose email is
  `delivered@resend.dev`, opened in the web app, new password set; an
  outbox email delivered by the cron job; login details email.

## Findings

### 12a (backend)

- A sibling who has not given consent cannot register a push token
  (`register_push_token` raises "not signed in"), so the consent gate
  also covers push. The test adds a consent row for the sibling.
- `supabase secrets set` and `supabase db query -f` against the hosted
  project need `--yes`; without it they fail quietly in scripts
  (HostedMutationConsentRequiredError). After fixing this, the dispatch
  secret was set again and Vault updated to match.

### 12b (sending and reset)

- Checked live on staging: the dispatcher refuses calls without, or
  with a wrong, `x-dispatch-secret`; `request-reset` gives the same
  answer for unknown usernames and returns 429 on the 4th request in an
  hour; a row queued with `notify()` was sent by the cron job within
  about a minute (status `sent`, 1 attempt); admitting a student and
  making a teacher with a test email both return `emailed_to`.
- Full reset run (throwaway teacher, email `delivered@resend.dev`):
  request, open the link on web, set a new password, land on the teacher
  home, sign in with the new password; the same link opened again shows
  "expired or already used". The teacher was deleted afterwards.
- Supabase stores only a hash of the recovery token
  (`auth.users.recovery_token`), and the emailed `token_hash` is that
  same value, so `verifyOtp({ token_hash, type: 'recovery' })` works
  without the redirect flow, and the link does not depend on Supabase's
  allowed-redirect list.
- Owner check still to do: open one real reset email from a phone and
  click the link (the test above used the token from the database, not
  the email itself).
- pgTAP tests that count outbox rows must only count their own rows:
  live rows on staging (from the checks above) broke one test until it
  filtered by body.

### 12c (screens)

- Checked on staging as the seed teacher (three test notifications from
  `notify()`): web at phone, tablet and desktop widths in light and
  dark, and Android. The bell shows the unread count, tapping a
  notification marks it read and opens its screen, "Mark all as read"
  clears the count, and the switch keeps its value after a reload.
- `notification_settings` is saved with update-then-insert, not upsert:
  an upsert also writes `user_id`, which the app is not allowed to
  update.
- Screen readers: a row is read as one label ("Unread. Title. Body.
  Time"); trailing full stops in the text are dropped first, or it reads
  "8 pm.." with a double stop. The bell's Badge is hidden from screen
  readers because the bell's own label already says "2 unread".
