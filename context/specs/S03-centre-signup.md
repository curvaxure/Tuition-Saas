# S03 Centre sign up and sign in

SaaS plan unit S03 (2026-12-24). Migration `20261224000200_centre_signup.sql`,
Edge Function `create-centre`, tests `58_centre_signup`, app screens
`FindCentreForm`, `SignInScreen` (canvas Auth-SignIn and W-SignIn),
`BrandHero`.

## Rules

- **Login addresses:** staff and students sign in with a username; the
  app turns it into `{username}@{centre code}.login.{APP_DOMAIN}`. Edge
  Functions take the code from `my_centre_code()` and the domain from the
  `APP_DOMAIN` secret.
- **Email sign in:** a Centre head who signed up, and platform staff, sign
  in with their own email. The sign-in field takes a username or an
  email.
- **Find your centre:** `centre_public(code)` and
  `centre_code_available(code)` (anon). The device remembers its centre
  (`src/stores/centre.ts`); on the web `{code}.{appDomain}` picks it.
  "Not X? Change centre" goes back to the find step.
- **Sign up:** `create-centre` (signed-in owner who proved their email
  with a one-time code) calls `create_centre(...)` (service role only):
  centre on a 14-day trial, branch limit 1 (solo) or 3 (institute), the
  Centre head profile (username `owner`, must set a password next), the
  current academic year (June to May), logo row, settings.
- **Password reset:** `request-reset` takes `{ username, centre }` and
  limits per centre (`reserve_reset(centre, username, limit)`); email
  logins use Supabase Auth's own reset email.
- Reserved codes (`internal.reserved_centre_codes`) can't be taken.

## Tests

- `58_centre_signup` (12): code checks, reserved codes, create_centre is
  backend only, the new centre's rows, reset limits per centre.
- Jest: username/login address helpers, sign-in screen find-centre and
  email paths.

## Decisions

- Email one-time code where the canvas shows a mobile number, until an
  SMS provider is set up (SMS costs money).
- Find-centre step added (not on the canvas) because one shared app
  needs to know the centre before a username means anything.
- Centre code is also the web subdomain.
