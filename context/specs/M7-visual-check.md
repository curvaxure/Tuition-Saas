# Unit M7: browser visual check of every screen

Branch `feat/saas-visual-check`, started 2026-12-25 off `main` (after the
full build merged). The design passes (M6) compared code with the canvas
by reading it, because no browser ran in those sessions; this unit ran the
web build in a headless Chromium against the local stack and looked.

## What was checked

- Every route of every role (site, student, teacher, office staff, Centre
  head, parent, platform owner): 132 routes, each at 390 x 844 and
  1440 x 900, light and dark = 528 screenshots, with console errors,
  failed API calls and sideways overflow recorded per screen.
- Detail screens opened with real demo records (assignment, quiz, doubt,
  lecture, attendance sheet, receipt, student, institute).
- Key screens compared side by side with their canvas boards (rendered
  from `design/canvas/` in the same browser).
- How to run it again: `scripts/visual-check/README.md`.

## Found and fixed

| Finding | Fix |
| --- | --- |
| Platform staff could not sign in ("You don't have access"): the pre-request gate stopped every call, `platform_me` included, because they have no centre profile | Migration `20261225190100_platform_staff_requests.sql` (`is_platform_staff()`, `check_request` lets active staff through), pgTAP `90_platform_staff_requests` |
| No seed login worked: seeds used `{user}@login.tuition.test`, the app signs in as `{user}@{code}.login.tuition.test` | `seed.sql`, `seed-demo.sql` use `@demo.login.tuition.test` |
| `seed-demo.sql` failed under tenancy ("Batch not found"): `act_as(null)` set claims with no user, so centre isolation hid every row | `act_as(null)` clears the claims |
| Sub pages showed two heads (the tab title in the top bar and an in-page back row) and the tab bar; canvas sub pages have one head with back, no tabs, no bell or avatar | `PageHeader` (student) and the shared doubt, assignment, quiz, attendance sheet, office content, student profile, admit, import and change plan screens set `useShellHeader`; the shell hides bell and avatar on phone sub pages |
| Phone titles cut ("Announc…", "Dashbo…") by the branch chip | Pages reached from More (staff) or Me (teacher) are phone sub pages with the branch chip on the year row; a short tab title keeps its width and the chip gives way |
| Branch and year pickers on centre-wide pages that read neither (admins, years, boards, policies, support access, close centre, branches) | Not shown there |
| Notifications title cut to "N…" (bell, avatar and "Mark all as read" on one row) | Standalone pages have no bell or avatar on phones (canvas X-Notifications, X-Settings); "Mark all read" as on the canvas |
| "Same as this device" cut in the Look control | "System" |
| Doubts showed "null" where the centre hides classmates' names | "A classmate" |
| Parent leave form: the picked chip had no visible label | Chip uses the ink tone like the kit's Chip |

## Checks

`npm run check` passes (575 Jest tests, web export); local pgTAP 70
files, 1,579 tests pass (with the demo data and the visual fixture
loaded).

## Shared files touched

`src/features/shell/AppShell.tsx`, `TopBar.tsx`, `StandaloneScreen.tsx`,
`shellHeader.ts` (new `ShellHeaderHost` context, `useShellHeader(null)`),
`locales/en.json` (`doubts.aStudent`, `doubts.detailTitle`,
`quizzes.detailTitle`, two wording changes).

## Not covered

- Native iOS and Android builds: this is the web build only (react-native-web).
  Fonts, safe areas, keyboard, gestures and native modules can differ on a
  device. A device or simulator pass is still to do.
- Tablet width (768) and 360 px phones were not captured.
- Flows that change data (saving forms, payments, chat sending) were not
  clicked through; screens were opened, not used.
- Chat screens show empty states only (no demo conversations).
- Smaller differences left as they are: teacher Announcements opens on the
  composer rather than a list; Classes tiles cut long batch names beside
  the "to grade" badge; the platform Team table's last column is cut at
  1440; Centre head dashboard shows a negative "Collected this month" with
  the demo refunds.
