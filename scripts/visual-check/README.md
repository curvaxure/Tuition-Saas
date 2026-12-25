# Browser visual check (web build, local stack)

Screenshots every screen of every role at phone (390 x 844) and desktop
(1440 x 900) sizes, in light and dark, and flags console errors, failed
API calls and sideways overflow. Used for unit M7 (2026-12-25). Local
only: never point it at the hosted project.

1. Local stack and data (see "Local testing" in `context/saas-plan.md`):
   `npx supabase db reset`, then load `supabase/seed-demo.sql` and
   `scripts/visual-check/seed-visual.sql` with psql (adds a parent
   `meera.shah26` and a platform owner `platform.owner@visual.test`).
2. `.env` with the local URL and publishable key; `npx expo export
--platform web --output-dir <dist>`; `node serve.mjs <dist> 8081`.
3. A Chromium: these scripts use `playwright-core` with the bundled
   `@sparticuz/chromium` (Playwright's own browser download is blocked
   in the build containers). Install both in a folder outside the repo
   and link its `node_modules` next to the scripts.
4. `node signin.mjs` (saves a session per role), then
   `node capture.mjs <role> all` for site, student, teacher, office,
   head, parent, platform. Shots and a JSON report per role go to
   `$OUT` (default `/home/claude/vc-out/shots`).
5. Compare with the canvas: `node serve-canvas.mjs design/canvas 8082`,
   then `node boards.mjs out.png 390 844 S-Home S-Assignment` renders
   boards side by side; `python3 -I sheet.py <dir> <out.png> [cols]`
   makes a contact sheet.

`routes.mjs` holds the route list and the demo record ids used for the
detail screens (from the local demo data).
