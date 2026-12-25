# Agent guide (parallel module work)

How the module threads (M1 to M5) and the lead thread work side by side
without breaking each other. `context/saas-plan.md` is the plan; this file
is the working agreement.

## Branches and merging

- Base branch: `feat/saas-build`. Each module works on its own branch off
  it (`feat/saas-website-onboarding`, `feat/saas-billing-console`,
  `feat/saas-parent`, `feat/saas-chat`, `feat/saas-policies`).
- Only the lead thread merges into `feat/saas-build`, after `npm run
  check` and pgTAP pass and the reviewer signs off. Merge order:
  M2, M5, M1, M4, M3.
- Before asking for a merge, merge the latest `feat/saas-build` into your
  branch and run the checks again.
- Commits: author `curvaxure <curvaxure@gmail.com>`, no Claude author or
  co-author lines, no secrets. Commit after each reasonable change.

## Database

- Migration versions (one range per module, ordered by dependency):
  M2 `202612241201xx`, M5 `202612241301xx`, M1 `202612241401xx`,
  M4 `202612241501xx`, M3 `202612241601xx`. The lead thread uses
  `2026122417xxxx` and later dates.
- pgTAP file numbers: M2 60-64, M5 65-69, M1 70-74, M4 75-79, M3 80-84.
- Every new tenant table: `select internal.tenant_table('public.x');`
  right after `create table` (adds centre_id, the fill trigger, RLS and
  the restrictive centre policy). Every migration that adds SECURITY
  DEFINER functions ends with `select public.adopt_definer_functions();`.
- Hosted Supabase: only the lead thread applies migrations there. Prefer
  additive changes (`create or replace`, `add column if not exists`,
  `create ... if not exists`). Drops of constraints, policies or
  functions raise a confirmation prompt on the hosted project that the
  owner must answer, so avoid them where an additive form works.
- Local test database of your own (so parallel runs don't clash):
  1. `SUPABASE_INTERNAL_IMAGE_REGISTRY=docker.io npx supabase start -x
     studio,imgproxy,vector,logflare,supavisor,postgres-meta,realtime,storage-api,edge-runtime`
     then `npx supabase db reset` (applies all migrations and the seed).
  2. Or, where the lead's stack is shared: as `supabase_admin`
     (password `postgres`) on `127.0.0.1:54322`, `create database
     agent_<module> template agent_tmpl;`, apply your new migrations to
     it with psql, and run
     `npx supabase test db --db-url postgresql://postgres:postgres@127.0.0.1:54322/agent_<module>`.
- Regenerate types with `npm run db:types:local`. On merge the lead
  regenerates `src/types/database.types.ts` from the merged schema.

## App code

- Pixel match the SaaS canvas boards in `design/canvas/` and the
  stylesheet `design/canvas/shared.css`. Use tailwind tokens only, no raw
  colours. Add/view/edit/delete flows live inside the screen where the
  item lives, never on a separate Manage page (owner rule, Dec 19).
- Locale keys go under your own group in `locales/en.json` (for example
  `site.*`, `billing.*`, `parent.*`, `chat.*`, `policies.*`).
- Shared files most likely to conflict: `locales/en.json`,
  `tailwind.config.js`, `src/components/ui/*`, `navConfig.ts`,
  `package.json` (`functions:deploy`), `database.types.ts`. Keep edits to
  them small and say in your report which ones you touched.
- Buyers are tuitions only (solo tutors and coaching institutes); drop any
  "School" option the canvas shows.

## Docs

- One spec per unit in `context/specs/`, named `S02-tenancy.md` for base
  units and `M1-website-onboarding.md`, `M2-billing-console.md`,
  `M3-parent.md`, `M4-chat.md`, `M5-policies.md` for modules, in the format
  of the existing specs (rules, screens, database, tests, decisions).
- Update `context/progress-tracker.md` and the code map for what you add.
- After every major change (a new feature, screen, module, migration
  group, security change or setup step), update `README.md` in the same
  branch so it still describes the app as it is: features, modules,
  roles, tests, setup and known gaps. Rule from the owner (2026-12-25).
- Every choice you made yourself goes in your spec under Decisions.

## Reporting

- Module threads report milestones to the reviewer session and ask the
  lead to merge when ready, with: branch and head commit, checks run,
  migrations to apply, new Edge Functions and secrets, shared files
  touched, and what was not checked.
