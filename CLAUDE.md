## Application Building Context

> **SaaS build (2026-12-24 on).** This repo is now a multi-centre SaaS:
> one shared app and one shared Supabase project for every tuition centre
> (solo tutors and coaching institutes), branded at runtime per centre.
> `context/saas-plan.md` is the source of truth and wins over anything
> below. Old rules that no longer hold: one backend per client and
> `clients/<id>` builds (branding is per centre at runtime); "4 to 10
> branches" (any number, by plan); the old requirements doc as the source
> of truth (now the SaaS canvas, `design/`, and
> `context/roles-and-permissions.md`); "stop and ask" and "do not add
> screens the spec does not ask for" (the owner gave full autonomy: make
> the best choice, note it in the spec, and add the screens a module
> needs). Parallel agents: read `context/agent-guide.md`.

This repository is the Tuition App: one Expo (React Native) codebase that
ships to web, Android and iOS for a tuition business with 4 to 10 branches.
Backend is Supabase (Postgres + RLS, Auth, Edge Functions, Realtime), files
are on Cloudflare R2. The app is white-label: each tuition owner gets
a personalised build from `clients/<client-id>/config.ts`.

Read `context/saas-plan.md` first (the SaaS build plan and current
unit), then the following files in order before implementing
or making any architectural decision:

1. `context/project-overview.md` — product definition,
   roles, goals, features, and scope
2. `context/architecture.md` — stack, folder boundaries,
   data and security model, and invariants
3. `context/ui-context.md` — look and feel, colour tokens, typography,
   components, navigation per role and key screen layouts
4. `context/code-standards.md` — implementation rules
   and conventions
5. `context/ai-workflow-rules.md` — development workflow,
   scoping rules, and delivery approach
6. `context/progress-tracker.md` — current phase, open questions,
   decisions, and the build plan (units in order)

The full requirements (permissions matrix, data model, key flows,
risks and costs) are in the doc "Tuition App: Requirements and Design":
https://claude.ai/artifact/B9WDwRL1SJmt1d4nZo2Lp6
If a context file and that doc disagree, stop and ask.

Update `context/progress-tracker.md` after each
meaningful implementation change, and `README.md` after
every major change (owner, 2026-12-25).

If implementation changes the architecture, scope, or
standards documented in the context files, update the
relevant file before continuing.

Quick commands (defined once the repo exists):

- `npm run check` — typecheck, lint, unit tests, web export
- `npm run db:test` — RLS and SQL (pgTAP) tests against the linked
  staging project; each file rolls back (no Docker needed)
- `npm run db:push` / `db:seed` / `db:types` — apply migrations, load
  the seed, regenerate `src/types/database.types.ts` (all `--remote`)
- `npx supabase start` — local stack in Docker (not used yet: no Docker)
