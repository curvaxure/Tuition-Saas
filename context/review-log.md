# Review log (SaaS build)

Reviewer for the parallel module branches (owner request, 2026-12-24):
check each branch as commits land, send corrections to the agent that
drifts, and sign off a branch before the lead merges it into
`feat/saas-build`. Branch for this file: `feat/saas-review` (the lead
merges it with the next module).

## What every branch is checked for

1. **Scope:** work stays in the branch's own module (see Units in
   `saas-plan.md`); nothing duplicated from another module; extra
   screens are fine when the module needs them.
2. **Screens:** match the SaaS canvas (`design/canvas/`, Parent boards
   too), built only from the repo's tokens (`tailwind.config.js`,
   `ui-context.md`) and `src/components/ui`; add/view/edit/delete for an
   item lives inside that item's own screen, never on a Manage page.
3. **Docs:** a spec in `context/specs/` in the existing format (owner
   request, Rules, Tests, Verify when done), `progress-tracker.md` and
   `saas-plan.md` updated, `architecture.md` / `ui-context.md` /
   `code-standards.md` when the change touches them, code map rerun.
4. **Correctness and safety:** new tables go through
   `internal.tenant_table` (restrictive `centre_isolation`), definer
   functions end with `adopt_definer_functions()`, pgTAP covers
   cross-centre reads and writes; migrations are new, additive files
   (no edits to applied ones) and only the lead applies them to the
   hosted project; no secrets; commits authored as curvaxure with no
   Claude author or Co-Authored-By lines; Razorpay test mode only.
5. **Roles doc:** fixed roles and policies as in the roles doc
   (copy in `context/roles-and-permissions.md`); buyers are tuitions
   only (solo tutors, coaching centres), never schools.
6. **Checks:** `npm run check` and local pgTAP pass on the branch.

## Log

### 2026-12-24: baseline on feat/saas-build (d284997)

- Commits: all authored curvaxure, no Claude lines. OK.
- Module branches not pushed yet.
- Docs drift (sent to the lead): `CLAUDE.md`, `ai-workflow-rules.md`,
  `project-overview.md` and `architecture.md` still describe the
  single-client white-label model (one backend per client,
  `clients/<id>` builds, "4 to 10 branches", "stop and ask", "do not
  add screens the spec does not ask for", the old requirements doc as
  source of truth). Module agents read these first. Asked for a short
  SaaS note at the top of each that points to `saas-plan.md` and says
  which old rules no longer hold (owner gave full autonomy; agents may
  add screens their module needs).
- `saas-plan.md` points to `context/agent-guide.md` (per-agent
  database from `agent_tmpl`); the file is not in the repo. Asked the
  lead to push it.
- `progress-tracker.md` SaaS status still says "S02 tenancy schema
  next"; S02-S04 are done. Asked the lead to update it.
- Spec naming for SaaS units not set; proposed
  `context/specs/S02-tenancy.md`, `M1-website-onboarding.md` and so on.
