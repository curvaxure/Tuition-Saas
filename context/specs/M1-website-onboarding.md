# Unit M1: Website, sign up, onboarding wizard, student import

SaaS module 1 (see `context/saas-plan.md`). Depends on S02 (tenancy), S03
(centre sign up backend, find centre, sign in) and S04 (tokens). Built on
branch `feat/saas-website-onboarding`, merged into `feat/saas-build` by the
lead session, which also applies the migrations to the hosted project.

Canvas pages: Website (W-Site-Home, -Features, -Pricing, -Demo, -Contact,
-Legal) and Sign up and onboarding (Signup, W-Signup, Onboard, W-Onboard).
Copies in `design/canvas/`.

## Goal

A tuition owner finds the product on the public website, starts a 14-day
free trial without a card, sets up their centre in a guided wizard (name,
logo, colour, web address, branches, board and classes, first batch,
staff, students) and lands on their dashboard with real data. Students can
be brought in from an Excel sheet, during setup or later from Students.

## Parts

- **M1a Website:** six public pages in the same Expo project (web only).
- **M1b Sign up:** email one-time code, centre details, trial started.
- **M1c Onboarding wizard:** eight steps, each saved as it is finished.
- **M1d Student import:** Excel or CSV upload with a check before import,
  in the wizard and on Admin → Students.

## Decisions

### Everywhere

- Buyers are tuitions only (owner, Dec 2026): solo tutors and coaching
  institutes with branches. Every place the canvas says "schools" or offers
  "School" is changed: the "Who it is for" third card becomes "Coaching
  chains" (many branches, one owner); the fourth plan is "Enterprise, for
  coaching chains" (more than 1,000 students, talk to us); the "You are a"
  chips are Solo tutor and Coaching institute only.
- Brand name, prices, phone, email, address, GSTIN and dates stay the
  canvas placeholders (`[Your brand]`, `[YOUR PRICE]`, `[X]`), in
  `locales/en.json` under `site.*`, so they are changed in one place. The
  web address suffix comes from the client config `appDomain`.
- New strings: `site.*`, `signup.*`, `onboarding.*`, `studentImport.*`.

### M1a Website

- Routes (route group `app/(site)/`): `/` (landing, see below),
  `/features`, `/pricing`, `/demo`, `/contact`, `/terms`, `/privacy`,
  `/refund` (one Legal screen with three tabs; each tab has its own
  address so the footer links land on the right policy).
- `/` shows the landing page on the web when nobody is signed in and the
  address is not a centre's own (`{code}.{appDomain}`); otherwise it does
  what it did (sign in, or the person's home). On Android and iOS the site
  pages redirect to sign in: the app is not a website.
- Header: logo + brand name, Features, Pricing, Book a demo, Contact, Sign
  in, Start free trial (yellow, small). Under 700 px the text links hide,
  as in the canvas. Footer: brand line, Product, Company, Legal columns and
  the copyright line. Active page underlined in yellow.
- Pricing: Monthly / Yearly toggle changes "a month" / "a year" and the
  billing note. Plans (Solo 50 students, 1 branch, 2 staff; Institute 300,
  3 branches, 15 staff, "Most popular"; Pro 1,000, unlimited; Enterprise
  custom, talk to us). Names, audience, prices and limits (cards and the
  limit rows of the compare table) come from M2's `public_plans()` when it
  is in the database (`getPublicPlans`, `planFacts.ts`), field by field;
  until then, or for a plan it doesn't list, the placeholder copy in
  `src/features/site/plans.ts`. Ticks and feature rows stay copy. Plan
  codes match M2's: starter, growth, pro, enterprise. No plans table here.
- FAQ items open and close (accordion, one tap target per question).
- Book a demo and Contact save a lead with `submit_site_lead()` (anyone may
  call it; table `site_leads`, platform wide, readable only by the
  platform team later in M2). Demo: name, phone (required), centre name,
  kind, size, best time to call. Contact: name, phone or email
  (required), topic, message (required). After sending, the canvas
  "Thanks" card. Limits: 5 leads per phone or email a day, then
  `lead_limit`; a hidden field filled in (bots) is accepted and dropped.
- Web layout: content width 1180 px, bands of 72 px (48 px under 700 px),
  columns that wrap (auto-fit) exactly as the canvas. The hero mock-up
  (dashboard card and phone) is drawn with views, not an image.

### M1b Sign up (`/signup`)

- Canvas Signup / W-Signup, three steps and a done screen. Step 1 asks for
  an **email** where the canvas shows a mobile number (S03 decision: SMS
  costs money and needs a provider; the canvas mobile field returns when
  SMS is set up). Copy: "We send a 6-digit code to this email. It becomes
  your owner login."
- Public sign-ups stay off in Supabase Auth. The new Edge Function
  `signup-start` (anyone may call it) makes the login for a new email (no
  password, email confirmed by the code that follows) and refuses an
  email that already has a centre or belongs to the platform team
  (`email_in_use`). Limit: 5 starts per email an hour and 300 a day in
  all (`signup_limit`), kept in `internal.signup_requests`. The app then
  asks Supabase Auth to email the code (`signInWithOtp`, no new users) and
  checks it (`verifyOtp`).
- Step 3: your name, centre name, You are a (Solo tutor, Coaching
  institute), How many students (Under 50, 50 to 300, 300 to 1,000, Over
  1,000), city. The centre's code (its web address) is made from the
  centre name (lower case letters and digits, first free one: `demotuition`,
  `demotuition2`, ...) with `suggest_centre_code()`; the owner can change
  it in the wizard. Then `create-centre` (S03) makes the centre on the
  14-day trial.
- Done screen: trial end date, web address, "Set up my institute"
  (wizard) and "Skip for now" (marks the wizard skipped; goes home).
- The owner's login has no password yet, so the must-change-password gate
  comes first either way; after it, a Centre head whose wizard is still
  pending is sent to `/onboarding` (from `/`, see M1c).
- "Already have an account? Sign in" and the Terms / Privacy links (open
  `/terms` and `/privacy`). The sign-in page's "Run a centre? Start a free
  trial" opens `/signup` (already there in S03).

### M1c Onboarding wizard (`/onboarding`)

- Centre head only (others go home). Phone: canvas Onboard (step title in
  the top bar, trial days left, progress bar, sticky Back / Skip / Save and
  continue). Tablet and desktop: W-Onboard (steps in a left sidebar, any
  step can be opened, trial card at the bottom; the form in a card, 640 px
  wide).
- State lives on the centre: `centres.onboarding_status` ('pending',
  'skipped', 'done'; new centres start 'pending', centres made before this
  unit count as 'done') and `centres.onboarding_steps` (the step keys
  saved so far). `my_centre_setup()` returns what the wizard shows.
  "Skip" on a step leaves it unsaved; the last screen lists it as skipped.
- `/` sends a signed-in Centre head (gate passed) with status 'pending' to
  the wizard; 'skipped' and 'done' go home as before.
- Steps (8), each saved by one database function as the Centre head:
  1. **Institute** (`institute`): logo (the existing organisation logo
     upload, Unit 09), centre name, type, city, GSTIN (optional; 15
     characters, India format). `save_centre_profile()`.
  2. **Your brand** (`brand`): one of six colours (canvas swatches) and the
     web address. The address can change only while nobody but the owner
     has a login at the centre (a login address contains the code);
     afterwards the field is read-only with a note. Live check "is free".
     Preview of the sign-in page. `save_centre_brand()` sets
     `brand_primary` and the code.
  3. **Branches** (`branches`): the places you teach, at least one. Each
     row opens to edit name and address; add and remove inside the step.
     Limit from the trial (`centres.branch_limit`: Solo 1, Institute 3).
     Branch codes (3 letters, receipts) are made from the name.
     `save_onboarding_branches(jsonb)`: adds, renames, and removes a
     branch only if nothing uses it yet (no classes, batches, people).
  4. **Board and classes** (`academics`): board (one: CBSE, ICSE, State
     board, IB, Competitive exams), mediums (any: English, Hindi, Marathi,
     Gujarati), classes (any of Class 1-12, JEE, NEET). Makes the board,
     mediums, the classes in every branch and their usual subjects
     (Class 1-5: English, Hindi, Mathematics, EVS; 6-10: English, Hindi,
     Mathematics, Science, Social Science; 11-12: Physics, Chemistry,
     Mathematics, Biology, English; JEE: Physics, Chemistry, Mathematics;
     NEET: Physics, Chemistry, Biology). Nothing picked earlier is removed
     (unticking only stops new use). `save_onboarding_academics()`.
  5. **First batch** (`batch`): batch name, class (from step 4), days,
     start and end time, room. In the first branch and the current year,
     the first board and medium; shift from the start time (before noon:
     morning). Makes the room (30 seats) if new, the batch, its subjects
     (the class's usual ones) and keeps the usual days and times on the
     batch (`batches.usual_days`, `usual_starts_at`, `usual_ends_at`, new
     and optional) so the timetable can offer them once a teacher is set
     (lectures need a teacher). `save_onboarding_batch()`.
  6. **Invite staff** (`staff`): name, role (Teacher or Admin), phone,
     email (optional) and username (suggested from the name, checked live).
     Uses `create-account` (Unit 10) in the first branch: teachers on a
     fixed monthly pay of ₹0 until set, admins with the Branch manager
     preset. There is no SMS yet, so the copy says the login details are
     emailed when an email is given, and the username and temporary
     password are shown once to share. The rows list the people added.
  7. **Import students** (`students`): M1d.
  8. **All set**: the checklist (saved steps ticked, skipped ones say
     "Skipped") and "Go to my dashboard". `finish_onboarding()` marks the
     wizard done.

### M1d Student import

- Template (Excel) columns: Name, Class, Batch, Roll number, Parent name,
  Parent phone, Fees due (₹, optional). Roll number becomes the username
  (same rule, 3-30 letters, digits, dot, dash, underscore); empty means
  "made from the name". One sheet, first row headings, up to 5,000 rows.
  CSV with the same headings is read too.
- Edge Function `import-students`, three actions:
  - `template`: the empty sheet (xlsx), as a file to save.
  - `check`: reads the uploaded file (base64), matches each row to an
    active batch of the current year by name (and class, if given) in the
    caller's branches, and returns the rows with their problems: name
    missing, parent phone missing or wrong, batch not found, class does
    not match the batch, roll number used twice in the sheet or already
    taken, fees due not a number. Nothing is saved.
  - `import`: up to 25 checked rows per call (the app sends them in turns
    and shows progress): each row becomes a student exactly as Admit does
    (`create_account_rows`), the temporary password is not shown (students
    sign in after the centre resets it or emails the parent; same as
    Admit's email). Fees due: when the batch has a fee, the year's fee
    plan is made with it as the opening balance (`create_fee_plan`); when
    it has none, the student is made and the row says "fees due not
    saved: set the batch fee first". A failed row does not stop the rest.
- Reading: our own small xlsx reader in `_shared/xlsx.ts` (zip + shared
  strings + first sheet), no third-party reader (the npm SheetJS copy has
  known advisories on reading files).
- Rights: the Accounts switch for the branch, or the Centre head (checked
  by `create_account_rows`, as Admit). Fees due also needs Fees.
- Screens: wizard step 7 (canvas Onboard step "Import students") and
  Admin → Students → "Import from Excel" (new button next to Admit; opens
  `/staff/students/import`, the same component on a page, in the canvas
  style). After the import, "N students imported" and the skipped rows
  with their problem.

### Database (migration `20261224140100_m1_onboarding.sql`)

- `centres`: `gstin text` (check: 15 characters, India format; M2 adds
  the same column earlier, so it is `add column if not exists` and the
  check is added only when no check on it exists),
  `onboarding_status text not null default 'pending'` (existing rows set
  to 'done'), `onboarding_steps text[] not null default '{}'`.
- `batches`: `usual_days smallint[]`, `usual_starts_at time`,
  `usual_ends_at time` (all optional).
- `site_leads` (platform wide, no centre, so not a tenant table and not
  made with `internal.tenant_table`): kind demo/contact, name,
  phone, email, centre name, centre kind, size, best time, topic,
  message, created_at. RLS on, no grants to `anon`/`authenticated`;
  written only by `submit_site_lead()`.
- `internal.signup_requests` (email, requested_at) and
  `reserve_signup()` (service role).
- Functions: `my_centre_setup()`, `suggest_centre_code(text)`,
  `save_centre_profile(...)`, `save_centre_brand(text, text)`,
  `save_onboarding_branches(jsonb)`, `save_onboarding_academics(text,
  text[], text[])`, `save_onboarding_batch(...)`, `mark_onboarding_step(text)`,
  `skip_onboarding()`, `finish_onboarding()`, `submit_site_lead(...)`,
  `onboarding_default_subjects(text)` (internal).
- Error hints: `centre_code_taken`, `centre_code_locked`, `gstin_format`,
  `branch_limit`, `branch_in_use`, `onboarding_class_missing`,
  `lead_limit`, `signup_limit`, `email_in_use`.

## Verify when done

- pgTAP (`70_onboarding.test.sql`): only the Centre head saves steps;
  another centre's data is never touched; code change allowed only while
  the owner is alone; branch limit and in-use removal; academics make
  classes and subjects in every branch and keep old ones; first batch
  makes room, batch, subjects and usual times; status and steps;
  leads from anon with limits; signup reservation limits.
- Jest: site header and footer links, pricing toggle, FAQ, demo and
  contact forms (validation and send); sign up steps (email check, code,
  centre details, done screen, skip); wizard step navigation, each step's
  form and save, branch limit, code check, staff add, finish; import
  check results, import in turns with progress, problems listed; Students
  screen opens import; `_shared/xlsx.ts` reads a real xlsx and CSV.
- Live on web (local stack): landing to sign up to wizard to dashboard,
  with the code read from the local mail inbox; import of a 10-row sheet.
- Phone 360-414, tablet 768-1024, desktop 1280: nothing cut off, no
  sideways scroll, touch targets 48 px; light and dark.
- `npm run check` passes; code map rerun.

## Findings (2026-12-24)

- Migrations `20261224140100_m1_onboarding.sql` and
  `20261224140200_m1_student_import.sql`; pgTAP `70_onboarding` (43
  checks) and `71_student_import` (4 checks) pass. Not applied to the
  hosted project (the main build thread applies migrations).
- Branches can't be deleted (audit rows point at them), so a branch taken
  out in the wizard is set inactive; one with batches, staff or students
  is refused with `branch_in_use`.
- Helpers called by the wizard's definer functions live in `public` as
  security invoker functions granted only to `app_definer`, because
  `app_definer` has no use of schema `internal`.
- Supabase Auth has sign ups switched off, so `signup-start` (anon) makes
  the login and the app then asks for the email code with
  `shouldCreateUser: false`. A sign up that stops after the code leaves a
  login with no centre; the same email can carry on later (`pending`).
  Clean-up of old ones is left open.
- Reading Excel: SheetJS reading has known advisories, so
  `import-students` reads `.xlsx` with its own small reader
  (`_shared/xlsx.ts`: zip directory, shared strings, first sheet) and
  CSV; the template is written with `npm:xlsx` (writing only) and served
  from R2 by a signed link, so the template button needs R2 secrets.
- Fees due in the sheet become the opening due of a fee plan only when
  the batch has fees set; otherwise the student is made and the result
  says the fee was not saved.
- Checks: typecheck (app and functions), lint, format, 456 Jest tests and
  the web export pass. No browser could be run on the build machine, so
  the pixel match to the canvas was checked by reading the canvas CSS,
  not by screenshots.
- Review (2026-12-24): migrations renumbered to M1's range
  `202612241401xx` and tests to 70-71 (the first versions clashed with
  M2, M3 and M5); pricing reads M2's `public_plans()`; `gstin` made safe
  to run after M2's migration (checked by adding M2's column first).
  Shared token names from `contracts-ui-tokens.md` (`ink`, `on-ink`,
  `onInk`, `inkOutline`, `label`, `body-tight`), and no arbitrary values:
  canvas sizes outside the scale are named module tokens, and gaps of 18
  and 22 (not on the 4-point scale) became 20 and 24, radius 10 became 12.
