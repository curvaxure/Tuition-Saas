# AI Workflow Rules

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

## Approach

Build this project incrementally with a spec-driven workflow. The
context files define what to build, how to build it, and where the
project stands. The Build Plan section of `progress-tracker.md` lists
the units in order; each unit gets a spec file `context/specs/NN-name.md` written
before it is built. Implement exactly what the current spec says. Do not
infer or invent behaviour. The requirements doc ("Tuition App:
Requirements and Design") is the source of truth for product rules.

## Scoping Rules

- Work on one unit at a time, in build-plan order.
- Prefer small, verifiable increments over large speculative changes.
- Do not combine unrelated system boundaries in a single step.
- Do not add features, screens, settings or dependencies the spec does
  not ask for, even if they seem useful. Write them down as suggestions
  in `progress-tracker.md` instead.
- A feature asked for by one client is built in the shared code behind a
  new feature flag that defaults to off. Never fork, never add a
  client-specific branch or `if` on client id.
- Security comes first: a table's RLS policies and tests are written in
  the same unit as the table, never "later".

## When to Split Work

Split an implementation step if it combines:

- A database migration and the screens that use it (do the migration,
  RLS and tests first, then the UI in the next step).
- An Edge Function and UI wiring.
- More than one role's screens.
- Behaviour not clearly defined in the context files or the spec.

If a change cannot be verified end to end quickly, the scope is too
broad. Split it.

## Handling Missing Requirements

- Do not invent product behaviour that is not in the context files,
  spec or requirements doc.
- If a requirement is ambiguous, stop and ask; once answered, write the
  answer into the relevant context file before implementing.
- If a requirement is missing, add it under Open Questions in
  `progress-tracker.md` and continue only with parts that do not depend
  on it.
- Items marked (guess) in the context files are allowed defaults but
  must be listed as open in `progress-tracker.md` until confirmed.

## Protected Files

Do not modify the following unless explicitly instructed:

- `src/types/database.types.ts` (generated; regenerate, never edit)
- Applied files in `supabase/migrations/` (add a new migration instead)
- `context/project-overview.md` scope sections and the requirements doc
- `app.json` / `app.config.ts` bundle ids, `eas.json` build profiles
- `.github/workflows/*` once CI is green
- Anything under `node_modules/` or third-party library internals

Never ask for, print, or commit real credentials. Use `.env.example`
with placeholders. Anything needing a real key (Supabase project,
R2, Resend, Apple/Google accounts, Sentry) is a step for the owner;
stop and ask.

## Keeping Docs in Sync

Update the relevant context file in the same change whenever
implementation changes:

- System architecture, boundaries or invariants → `architecture.md`
- Tables, policies, storage layout → `architecture.md`
- Conventions → `code-standards.md`
- Tokens, components, layouts → `ui-context.md`
- Feature scope → `project-overview.md` (only with the owner's yes)
- Always → `progress-tracker.md`
- Every major change (feature, screen, module, migration group,
  security change, setup step) → `README.md`, so it still describes the
  app as it is (owner, 2026-12-25)
- Code changed → rerun `npm run code-map`, which rewrites
  `context/code-map/` (per feature: files, imports, exports with
  parameters and props, where each is used, backend calls; plus every
  SQL function). Generated: never edit it by hand (owner, 2026-12-11).

## Before Moving to the Next Unit

1. The unit works end to end within its scope on web and on at least one
   native platform (Android emulator or device). iOS: no iPhone or Mac
   is available (owner, 2026-12-09). Until one is, avoid iOS-only APIs
   and keep platform code in `.native.tsx` / `.web.tsx` files. Before
   the first iOS release (Unit 26) the app must be checked on a real
   iPhone (borrowed, or the client's) through Expo Go or a TestFlight
   build from EAS; an EAS build alone does not test anything.
2. Every unit that adds or changes a screen is checked at three widths:
   phone (360-414 px, Android emulator), tablet (768-1024 px) and
   desktop (1280 px and up, web), in light and dark. Nothing is cut
   off, overlaps or scrolls sideways; touch targets stay at least 48
   px; the layout follows `ui-context.md` for that width. The spec's
   "Verify when done" list includes this item (owner, 2026-12-09).
3. Every item in the spec's "Verify when done" checklist is true.
4. No invariant in `architecture.md` was violated.
5. New tables have RLS and pgTAP tests; `npm run db:test` passes.
6. `npm run check` passes (typecheck, lint, unit tests, web export).
7. New strings are in `locales/en.json`; no hard-coded text.
8. Nothing client-specific was added to `src/`; client differences go
   in `clients/<id>/config.ts`.
9. `progress-tracker.md` reflects the completed work and any new open
   questions.
10. `npm run code-map` was rerun and its output committed.
11. `README.md` describes the change if it is a major one.
