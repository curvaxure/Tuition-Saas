# New client checklist

The starting point for a new client. Do not build this folder directly:
`app.config.ts` refuses client ids that start with `_`.

1. Copy this folder to `clients/<client-id>/` (lowercase, digits, dashes).
2. In `config.ts`, fill every value: `id` (same as the folder), name,
   slug, scheme, bundle ids, `appDomain` (the client's web domain; staff
   and students sign in as `{username}@login.{appDomain}` behind the
   scenes), accent colours, support contact, store text, feature flags.
3. Accent colours must pass the contrast check (text on the primary and
   primary-as-text at 4.5:1). The check script arrives in Unit 25.
4. Replace the images in `assets/` with the client's icon, splash and
   logo (same file names and sizes). `logo.png` (square, at least 256 px)
   is shown on the sign-in screen.
5. Build with `CLIENT=<client-id>`.

Backend setup (Supabase project, R2 bucket, Resend, EAS project,
registry entry) is in `context/architecture.md` under "Setting up a new
client"; the script for it comes in Unit 25.
