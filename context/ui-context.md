# UI Context

Look set by the owner on 2026-12-09: pure white background, one bright
yellow primary colour (#FFDA08), clean. Visual preview of key screens:
https://claude.ai/artifact/4u3Lk5y28rzXn4UF4D8KYq
The app is white-label: each client's config (`clients/<id>/config.ts`)
may override the `--accent-*` tokens, plus the app name, icon, splash and
logo. All other tokens are shared by every client. The values below are
the default theme. A client colour must pass the contrast check (text on
the primary and primary-as-text at 4.5:1) before a build; the setup
script rejects it otherwise.

## Theme

Light and dark themes are both in the MVP (decided 2026-12-09). The app
follows the phone or browser setting by default; Settings lets a user pick
System, Light or Dark (guess). Components use tokens only, so they work in
both themes without changes.

The design language is **clean, bright and warm** (owner's direction,
2026-12-09): a pure white background, lots of white space, and **one
primary colour, a bright yellow (#FFDA08, chosen by the owner)**, used for main buttons, the active tab
and highlights. Everything else is warm black, warm greys and white.
Red and green appear only for status (overdue/absent, paid/present),
always with a word. No second accent colour, no blue, no gradients. It
must work for a 12-year-old on a parent's budget Android phone and for a
front-desk Admin on a desktop browser all day.

### Design principles

1. **One main action per screen.** The primary button is obvious ("Mark
   attendance", "Record payment"). Secondary actions sit in a menu.
2. **Today first.** Every role's home answers "what do I need to do or
   know today?" before anything else.
3. **Big, forgiving targets.** Minimum 48 × 48 dp touch targets, 16 px
   body text, generous spacing. Destructive actions ask for confirmation
   and say what will happen.
4. **Never colour alone.** Status uses colour + icon + word (Present,
   Absent, Late, On leave, Paid, Pending).
5. **Numbers people trust.** Money in ₹ with Indian grouping (₹1,23,450),
   tabular figures, right-aligned in tables. Dates as "Mon, 14 Dec" and
   times as "4:30 PM" in IST.
6. **English now, ready for more.** English only in the UI, but every
   string comes from `locales/en.json` and layouts must not break with
   longer text, so a language can be added later. No text in images.
7. **Fast on weak networks.** Skeletons instead of spinners, cached data
   with an "offline" banner, images compressed, lists virtualised.
8. **Same app, role-shaped.** Shared components and patterns across roles;
   the navigation and home screen change per role, not the visual style.
9. **Accessible.** WCAG AA contrast (4.5:1 text, 3:1 large text and UI),
   every icon button has an accessibility label, supports system font
   scaling up to 200% without clipping.

## Colors

Tokens are CSS custom properties (NativeWind supports them on native
through `vars()`), exposed as Tailwind colours with the same names
(e.g. `bg-surface`, `text-muted`, `border-default`).

Class names as built in Units 01-02 (`tailwind.config.js`; hex values
in `src/theme/tokens.ts`, the single source, applied by `ThemeProvider`
with `vars()` for the active scheme and client accent; props that need a
colour value, such as icon, spinner and placeholder colours, read
`useTheme().colors`. Tailwind's default palette is removed):

- Background: `bg-base`, `bg-surface`, `bg-subtle`, `bg-accent`,
  `bg-accent-strong`, `bg-accent-soft`, `bg-error`, `bg-error-soft`,
  `bg-success`, `bg-success-soft`, `bg-warning-soft`, `bg-overlay` (dim
  layer behind sheets and dialogs: light `rgba(28,26,23,0.4)`, dark
  `rgba(0,0,0,0.6)`)
- Text: `text-primary`, `text-secondary`, `text-muted`,
  `text-on-accent`, `text-accent` (primary-as-text `#806A00`),
  `text-error`, `text-success`, `text-warning`
- Border: `border-default`, `border-strong`, `border-focus`,
  `border-accent`; ring: `ring-focus`
- Type sizes: `text-display`, `text-title`, `text-heading`,
  `text-body`, `text-small`, `text-caption` (size + line height; weight
  is set separately)
- Spacing `1`-`12` = 4-48 px on the 4-point scale (`p-4` = 16 px),
  plus `14` = 56 px (lg button, list row);
  radius `rounded-md`, `rounded-2xl`, `rounded-3xl`, `rounded-full`
- Breakpoints `tablet:` (768 px) and `desktop:` (1200 px)
- Font families (custom fonts need one family per weight on native, so
  there are no `font-*` weight utilities): `font-sans` (Inter 400),
  `font-medium`, `font-semibold`, `font-bold`, `font-mono` (JetBrains
  Mono 400)
- Do not override a component's classes with `className` (no
  tailwind-merge, so the winner is unreliable); add a prop instead, e.g.
  `Card padded={false}`, `Button align="center"`.

Components use tokens only; no hard-coded hex values. Each client's config may replace
the four `--accent-*` tokens with its own brand colour (same rules:
filled buttons use dark text unless white text passes 4.5:1).

| Role | CSS Variable | Light | Dark |
| --- | --- | --- | --- |
| Page background | `--bg-base` | `#FFFFFF` | `#0E0F11` |
| Surface (cards, sheets) | `--bg-surface` | `#FFFFFF` | `#17181B` |
| Subtle fill (inputs, placeholders, toggles) | `--bg-subtle` | `#F5F3EF` | `#212226` |
| Primary text | `--text-primary` | `#1C1A17` | `#F3F4F6` |
| Secondary text | `--text-secondary` | `#45413A` | `#CDD0D5` |
| Muted text | `--text-muted` | `#6B665C` | `#9A9DA4` |
| Primary (yellow #FFDA08): buttons, active tab, highlights | `--accent-primary` | `#FFDA08` | `#FFDA08` |
| Text and icons on primary | `--text-on-accent` | `#1C1A17` | `#111111` |
| Primary as text (links, "Open", selected icons) | `--accent-primary-text` | `#806A00` | `#FFE45C` |
| Primary pressed | `--accent-primary-strong` | `#F0CB00` | `#FFE680` |
| Primary tint (selected row, active tab pill, alerts) | `--accent-primary-soft` | `#FFF8D6` | `#3A3214` |
| Border | `--border-default` | `#EFECE6` | `#27282D` |
| Secondary (deep blue): secondary buttons, info, upcoming, homework | `--accent-secondary` | `#2F4FD8` | `#8FA6FF` |
| Secondary as text and icons | `--accent-secondary-text` | `#2F4FD8` | `#A9BBFF` |
| Secondary tint (secondary button background) | `--accent-secondary-soft` | `#ECF0FF` | `#1E2442` |
| Text on secondary | `--text-on-secondary` | `#FFFFFF` | `#0E0F11` |
| Tertiary (purple) as text and icons: dashboard tiles, variety | `--accent-tertiary-text` | `#6B3FD1` | `#B39CFF` |
| Tertiary tint | `--accent-tertiary-soft` | `#F1EBFF` | `#2A2140` |
| Info / upcoming | `--state-info` | `#2F4FD8` | `#A9BBFF` |
| Info tint | `--state-info-soft` | `#ECF0FF` | `#1E2442` |
| Border strong (inputs, outline buttons) | `--border-strong` | `#DDD8CE` | `#3C3E44` |
| Focus ring | `--focus-ring` | `#806A00` | `#FFE45C` |
| Error / absent / overdue | `--state-error` | `#C62828` | `#F07171` |
| Error tint | `--state-error-soft` | `#FDECEC` | `#3A1E1E` |
| Success / present / paid | `--state-success` | `#1B7F45` | `#4CC38A` |
| Success tint | `--state-success-soft` | `#E7F6EE` | `#18322A` |
| Due soon / late / pending (amber) | `--state-warning` | `#A15C00` | `#FFB45C` |
| Warning tint | `--state-warning-soft` | `#FFF1DE` | `#3A2A12` |

Dark theme is Graphite (owner's pick, 2026-12-30): cool neutral greys with no
yellow cast; the yellow accent and state colours are unchanged.

Contrast was checked (WCAG AA 4.5:1): `#1C1A17` on the yellow `#FFDA08`
is 12.6:1; `#806A00` on white 5.3:1; amber, blue, green and red each pass 4.5:1 on
their tint in both themes (checked in `src/theme/__tests__/tokens.test.ts`); muted
`#6B665C` on white 5.7:1. **Never put white text on the yellow** (1.4:1
fails), and never use the yellow itself for text or thin icons. Chart
marks (bars, sparklines) use `--chart-mark` `#A88D00` (3.2:1 on white),
with the latest period in `#806A00`.

Status style (owner's pick, 2026-12-09, "style B"): **icon + coloured
word, no background, no pill.** 16 px stroke icon, 14 px semibold word,
6 px gap. Used everywhere: attendance, fees, assignments, leave,
lectures. The `StatusLabel` component is the only way to show a status.

| Status | Colour | Icon |
| --- | --- | --- |
| Present / Paid / Approved / Marked | success `#1B7F45` | check |
| Absent / Rejected / Needs substitute | error `#C62828` | alert-circle |
| Late / Pending / Not yet / Not submitted | warning amber `#A15C00` (dark `#FFB45C`) | clock |
| Upcoming | info blue `#2F4FD8` (dark `#A9BBFF`) | calendar-clock |
| On leave / Cancelled | muted `#6B665C` | calendar-off |

(Colours changed 2026-12-15, owner: "add colour for different things":
waiting is amber, upcoming blue; still no pill.)

Fees never use red or "overdue" on student screens (see Screens and Navigation below).

Subject look (2026-12-15, owner: "do like google classroom, not just colour
but some graphics"): every subject has a colour and three line drawings,
picked from its name (maths, physics, chemistry, biology, science, English,
languages, social studies, computers; anything else gets one of five
colours fixed by its name). `src/theme/subjects.ts` holds the colours (white
text passes 4.5:1 on each, tested); `src/components/SubjectArt.tsx` has
`SubjectBanner` (Classroom-style header with big faint drawings),
`SubjectCard` (banner + what is inside, in a grid on Classroom, Classes
and Content) and `SubjectBadge` (small coloured square on lecture cards).

Branch colour: none. Branches are told apart by name chips only, so the
one-primary-colour rule holds.

## Typography

| Role | Font | Variable |
| --- | --- | --- |
| UI text (Latin) | Inter | `--font-sans` |
| Numbers in tables and money | Inter with tabular figures (`font-variant-numeric: tabular-nums`) | `--font-sans` |
| Code / IDs (admission no, receipt no) | JetBrains Mono | `--font-mono` |

Loaded from `@expo-google-fonts/inter` (400, 500, 600, 700) and
`@expo-google-fonts/jetbrains-mono` (400) with `useFonts` in
`app/_layout.tsx`; the splash screen stays until they load. Icons:
`lucide-react-native` through the `Icon` wrapper (16, 20, 24; stroke 2).

| Style | Size / line height | Weight | Use |
| --- | --- | --- | --- |
| Display | 24 / 30 | 700 | Dashboard big numbers |
| Title | 20 / 26 | 600 | Screen titles |
| Heading | 17 / 22 | 600 | Card and section titles |
| Body | 15 / 22 | 400 | Default text |
| Body strong | 15 / 22 | 600 | Names, amounts |
| Small | 13 / 18 | 400 | Meta text, table cells on web |
| Caption | 12 / 16 | 500 | Labels, badges, timestamps |

## Spacing

4-point scale: 4, 8, 12, 16, 20, 24, 32, 40, 48. Screen padding 16 on
phones, 24 on tablet/web. Gap between cards 12. Inside cards 16.

## Border Radius

| Context | Class |
| --- | --- |
| Inline / small UI (badges, chips, inputs, buttons) | `rounded-md` (8 px) |
| Cards / panels / list groups | `rounded-2xl` (16 px) |
| Modals / bottom sheets / overlays | `rounded-3xl` (20 px), sheets round top corners only |
| Avatars, status dots | `rounded-full` |

## Elevation

Flat and clean: white cards on the white page are separated by a 1 px
`--border-default` hairline and spacing, no shadow, no grey page fill.
Only floating things get a shadow: bottom sheets, menus, toasts, FAB
(`shadow-md` equivalent, soft, 8-12 % black).

## Component Library

Own kit in `src/components/ui/`, built on React Native primitives and
NativeWind classes. No third-party UI kit (guess). Each component has a
typed props interface, supports `disabled`, `loading` and accessibility
props, and uses tokens only.

Primitives (`src/components/ui/`):

- `Text` (variants from the type scale), `Heading`
- Calendars (2026-12-15, owner: "use a UI library for the calendar"):
  `react-native-calendars`, wrapped as `AppCalendar` (app colours and
  fonts, weeks from Monday). `DateField` opens it in a `Popover` (bottom
  sheet on phones, dropdown under the field on wider screens), the same on
  web, Android and iOS. The timetable month view uses it with a custom day
  cell: lectures as subject-coloured dots (phone) or chips (wide).
- `Button` kinds (2026-12-15): primary = the main action (yellow,
  filled); secondary = other actions (blue tint, blue label); outline =
  neutral (Cancel, Back); ghost = minor, text only; danger = delete, sign
  out, refund (red). Sizes md and lg; icon left; loading state.
  `IconButton`. A client may set its own secondary colour
  (`accent.<scheme>.secondary` in `clients/<id>/config.ts`).
- `TextField`, `PasswordField`, `NumberField`, `MoneyField` (₹, paise
  under the hood), `TextArea`, `SearchField`
- `Select` (bottom sheet on phone, dropdown on web), `MultiSelect`,
  `DatePicker`, `TimePicker`, `Checkbox`, `Switch`, `RadioGroup`,
  `SegmentedControl`
- `FormField` (label, hint, error message; wraps any input for
  react-hook-form)
- `Card`, `ListItem`, `ListSection`, `Divider`, `Image` (expo-image with
  NativeWind classes)
- `Checkbox` and `RadioGroup` are built (Unit 05): the checked state is
  a yellow fill with a dark tick and the border stays strong, because
  yellow alone on white is too faint
- Built in Unit 08: `DateField` (the platform's date picker; the
  browser's date input on web; value "YYYY-MM-DD"), `Select`
  `variant="field"` for forms (label above, 48 px, error below),
  `ListItem` `subtitleLines`.
- Setup screens (Unit 08, `src/features/setup/`): one page per area with
  a list and an in-place `EditorCard` form; `ChoiceChips` switch parts
  (page tabs use `oneLine`: one line that slides sideways on phones); `PickList` ticks branches or batches, grouped by
  class with "All of Class 9".
- Built in Unit 11: `Switch` (label, one-line description, yellow
  track with an outlined knob; role `switch`). List-and-editor pieces
  moved to `src/components/editor.tsx` (`SectionHeader`, `EditorCard`,
  `ChoiceChips`, `PickList`, `QueryView`, `PageBody`) and form wrappers
  to `src/components/formFields.tsx`. Accounts feature
  (`src/features/accounts/`): `FormUsernameField` (checked 400 ms after
  typing stops: "Available" / "Already taken, try another."; the
  person's own name is not checked), `TemporaryPasswordCard` (shown
  once, Copy), `PermissionSwitches` (preset chips + one switch per area;
  changing a switch shows "Custom"), `PersonActions` (change username,
  reset password, deactivate / reactivate, delete with the 30-day note /
  restore), `PersonStatusLabel`.
- Follow-up: editor cards stretch to the full content width on desktop
  (setup and accounts); a narrower form column would read better.
- `PasswordRules` (auth feature): live checklist under a new-password
  field (At least 8 characters, Contains a letter, Contains a digit); a met rule turns
  green with a tick, an unmet one stays grey with an empty circle. The
  rules live in `PASSWORD_RULES` next to the form schema.
- Built in Unit 06: `Avatar` (initials on accent-soft, fixed size),
  `Menu` (bottom sheet on phone with `bg-overlay` behind it; on wide
  screens a dropdown under the button that opened it, placed with
  `useMenuAnchor`, no dimming, flips above when there is no room below;
  items are `menuitem` or radio),
  `Select` (a button showing the value that opens a `Menu` of radio
  items)
- Web conventions (2026-12-12): pressable things show `hover:bg-subtle`
  as well as `active:`; the page scrolls in a full-width area (scrollbar
  at the window edge) with content centred inside (`max-w-content`);
  scrollbars are thin in the theme's border colour and `<html>` gets the
  theme's `color-scheme`; the side nav hides its scrollbar. One codebase:
  a component that must differ on web gets a `Name.web.tsx` file.
- `Badge` (counts only), `StatusLabel` (icon + coloured word), `Chip`, `Avatar`
- `Sheet` (bottom sheet), `Dialog`, `ConfirmDialog`, `Menu`
- `Toast`, `Banner` (offline, info, warning)
- `Skeleton`, `EmptyState`, `ErrorState`, `Spinner` (rare)
- `Tabs` (in-screen tabs), `Stepper` (wizard steps)

Composite components (`src/components/` and feature folders):

- App shell (built in Unit 06, `src/features/shell/`): `AppShell`,
  `BottomTabBar`, `SideNav`, `TopBar` (bell and account menu inside),
  `NavButton`, `ScopePickers` (branch Select for SuperAdmin, fixed
  branch chip for Admin, year Select for all staff), `MoreScreen`;
  menus per role in `navConfig.ts`. `AccountSwitcher` (Unit 06b) takes
  the avatar's place for students: "Add another child", and with two or
  more children the first name, "Switch child" list and "Sign out
  <name>"; Settings and Report a problem stay in it.
- Data: `DataTable` (web/tablet; sortable, sticky header, row actions),
  `ListOrTable` (cards on phone, table on wide screens), `FilterBar`,
  `StatCard` (value + sparkline + change vs previous period), `PeriodToggle` (Month / Year), `TrendBarChart` (single series, hover tooltip)
- Domain: `LectureCard`, `TimetableWeek`, `TimetableDay`,
  `AttendanceSheet` (row per student, tap to toggle, bulk "all present"),
  `AttendanceSummary`, `LeaveRequestCard`, `FeeSummaryCard`,
  `PaymentForm`, `ReceiptView`, `AnnouncementCard`,
  `AudiencePicker`, `ApprovalQueue` (teacher announcements),
  `NoteItem`, `RecordingPlayer` (embedded YouTube, no link shown),
  `AssignmentCard`, `InstallmentList` (two installments with Paid / Pending / Upcoming),
  `PaySummaryCard` (teacher, Phase 2),
  `SubmissionRow`, `GradeForm`, `FileUploader` (pick, shrink images to
  1600 px, progress bar, retry; Unit 09), `FileViewer` (image inline;
  PDF and Office files as a row opened by the system),
  `ConsentScreen`, `ClashWarning`, `PersonHeader`
- Policies (SaaS M5, `src/features/policies/`): `StaffLevelsGrid`
  (preset chips, then a None/View/Edit/Full `LevelPicker` per permission;
  plan-locked rows), `SegmentedChoice` (canvas `.seg`),
  `CentrePoliciesScreen`, `LectureRequestCard` (teacher asks to cancel or
  move), `LectureRequestsQueue` (office approve/decline, top of
  Timetable), `SupportAccessScreen`, `SupportTicketsScreen`,
  `CloseCentreScreen`, `DeleteAccountCard` (Settings), `MyTeachingCard`
  (Centre head profile), `ChooseCentreScreen` (`/choose-centre`). The
  staff account menu adds "Switch centre" and, for a Centre head who
  teaches, "Switch to Teacher view" / "Switch to Centre head view".

- SaaS website, sign up and wizard (M1, 2026-12-24): `Chip` and
  `ChipGroup` (canvas `fchip`, one or many values). Shared names
  (`/mnt/project-files/.task-notes/shared/contracts-ui-tokens.md`):
  `bg-ink`, `text-on-ink`, `text-on-ink-muted`, `border-on-ink-muted`;
  `Text`/`Icon` tones `onInk`, `onInkMuted`; `Button` size `sm` and kinds
  `ink` and `inkOutline`; font sizes `label` 14/18 and `body-tight` 15/20.
  M1 module tokens: font sizes `site-hero(-sm)`, `site-h2(-sm)`,
  `site-lead`, `site-body`, `site-panel`, `site-panel-lead`, `site-small`,
  `site-link`, `site-foot`, `site-title`, `site-legal-h`, `plan`, `price`, `otp`,
  `micro`; tracking `hero`, `h2`, `display`, `kicker`, `eyebrow`, `panel`,
  `tight`, `otp`; border width `1.5`; spacing `7` (28) and `18` (72); widths `max-w-site` 1180,
  `site-intro` 860, `site-narrow` 820, `site-text` 680, `site-legal` 1060,
  `site-copy` 640, `signup` 440, `wizard` 640, `w-seg` 320,
  `w-signup-panel` 520, `w-wizard` 248, `w-18`/`h-18` 72. No arbitrary
  values. A font size that comes before `body` in the scale (title,
  display) is set with the `Text` variant, not a class, so the variant's
  own size can't win. Website parts in `src/features/site/parts.tsx`
  (Wrap, Band, Kicker, PageTitle, SectionTitle, Lead, SiteCard, Columns,
  FeatureCard, FaqItem).

## Layout Patterns

- **Breakpoints**: phone < 768 px; tablet 768-1199; desktop ≥ 1200.
- **Phone**: top bar (title, bell, avatar) + bottom tab bar with 4-5 tabs.
  Detail screens push onto a stack with a back arrow. Forms are full
  screen with a sticky bottom action bar.
- **Tablet / desktop web**: fixed left side nav (240 px, collapsible to
  icons), top bar with branch picker (SuperAdmin), year picker, search,
  bell and account menu. Content max width 1200 px (`max-w-content`); lists read top to bottom (the notification inbox) use `max-w-reading` (720 px).
  On phones, staff see the branch and year pickers in a row under the
  top bar. Lists become tables.
  Master-detail for people and leave requests (list left, detail right).
- **Forms**: one column on phone; two columns on desktop for long forms
  (admission). Long forms are split into steps with a `Stepper`.
- **Modals**: bottom sheet on phone, centered dialog (max 560 px) with dim
  backdrop on desktop.
- **Lists**: search at top with a `FilterButton` beside it on the same
  line (`src/components/filterButton.tsx`: opens a menu of choices, icon
  only on phones, tinted while filtered; pass it to `ListSearch` as
  `filter`). Page tabs stay `ChoiceChips oneLine` with the filter button
  beside them when the filter belongs to one tab (Fees dues). Chips that
  wrap are only for form choices. Then virtualised list, pull to
  refresh on phone, empty state with one clear action.
- **Loading**: skeletons shaped like the content; never a full-screen
  spinner after first launch.
- **Offline**: thin `Banner` under the top bar, cached content stays.
- **Gates**: change password and consent are full-screen, no navigation
  chrome.

## Icons

lucide-react-native. Stroke icons only, stroke width 2. Sizes: 16 inline
with text, 20 in buttons and list rows, 24 in tab bars and top bar.
Icon-only buttons always have an accessibility label and a 48 dp hit
area.


## Screens and Navigation

How each role moves through the app and what the key screens contain.
Tokens and components named here are defined in the sections above.
Visual preview (white + yellow #FFDA08, status style B): https://claude.ai/artifact/4u3Lk5y28rzXn4UF4D8KYq The
screen list per role matches the requirements doc. Layouts are my
proposal **(guess)** until the owner reviews them.

### Route map (Expo Router)

Each role has its own URL prefix (`/student/...`, `/teacher/...`,
`/staff/...`), decided 2026-12-09: route groups like `(student)` do not
add to the URL, so two roles' screens would share one address. Only
`(auth)` stays a group (sign-in has no role yet).

```
app/
  _layout.tsx                 providers (Query, i18n, theme), session guard
  index.tsx                   web, signed out, no centre host: website
                              landing (M1); else sign in or role home
  (site)/                     M1 website (web only): features, pricing,
                              demo, contact, terms, privacy, refund
  onboarding.tsx              M1 setup wizard (Centre head, 8 steps)
  (auth)/
    sign-in.tsx
    signup.tsx                M1 sign up: email, code, centre, done
    forgot-password.tsx
    change-password.tsx       forced on first login
    consent.tsx               students, after password change
  student/
    _layout.tsx               tabs on phone, side nav on wide
    index.tsx                 Home
    timetable/index.tsx       week; lecture/[id].tsx opens on top (Unit 14)
    classroom/index.tsx       subjects list
    classroom/[batchId]/[subjectId].tsx notes, recordings, class notes, assignments
    assignments/[id].tsx
    announcements.tsx
    me/attendance.tsx         My attendance (Unit 16; Me is a stack)
    fees.tsx
    me/leave.tsx, me/leave-new.tsx  self absence (Unit 17; under Me, Home
                              gets an "I will be absent" button when built)
    exams/...                 (Phase 2) marks, report cards, progress
    doubts/...                (Phase 2) subject doubt forum
    profile/...
  teacher/
    _layout.tsx
    index.tsx                 Today
    timetable/index.tsx       week; lecture/[id].tsx opens on top (Unit 14)
    classes/index.tsx
    classes/[batchId]/[subjectId].tsx subject content (same page as students, with add/change), assignments, grading
    timetable/attendance/[id].tsx  attendance sheet (Unit 16; in the
                              Timetable stack, opened from Today and the
                              lecture detail)
                              cancel, move, restore: on the lecture
                              detail (Unit 15), no separate route
    doubts.tsx                (Phase 2)
    profile/...
  staff/                      Admin and SuperAdmin
    _layout.tsx
    index.tsx                 Dashboard (cross-branch for SuperAdmin)
    students/...  teachers/...  (students/import.tsx: Excel import, M1)  timetable/...  attendance/...
    leave-requests/...  fees/...  content/...  announcements/...
    setup/...                 classes, batches, rooms, subjects
    enquiries/... (P2)  exams/... (P2)  promotion/... (P2)  reports/... (P2)
    audit-log.tsx  problems.tsx  chat.tsx  chat-reports/... (M4)
    super/                    SuperAdmin only (guarded)
      branches/...  admins/...  transfers/...  years/...  boards/...
      consent-requests/...  backups.tsx (P3)
  notifications.tsx           shared inbox
  settings.tsx                notifications
  report-problem.tsx
```

Root guard order (in `app/_layout.tsx`, mirrored by RLS):

1. No session → `(auth)/sign-in`
2. `must_change_password` → `(auth)/change-password`
3. Student without current consent → `(auth)/consent`
4. Otherwise → the role's home (`/student`, `/teacher`, `/staff`). A
   user can never open another role's section (redirect to own home).

### Navigation per role

Phone: bottom tabs. Tablet and web: side nav with the same items, plus
the "More" items listed directly. Hidden items: Admin items whose
permission switch is off are removed, not greyed.

| Role | Tabs (phone) | Side nav extra items (wide screens) |
| --- | --- | --- |
| Student | Home · Timetable · Classroom · Chat · Me (M4: Updates opens from Home, as in the canvas) | Updates, Exams (P2), Doubts (P2). Fees live inside Me, never on Home or in the main menu |
| Teacher | Today · Timetable · Classes · Chat · Me (canvas adds Doubts) | Leave (P2), My pay (P2, own pay summary only), Announcements (draft, sent for approval) |
| Admin | Dashboard · Attendance · Timetable · Chat · More (M4, canvas Chat boards) | Students, Teachers, Leave requests, Fees, Content, Announcements (incl. approvals), Setup, Audit log, Enquiries (P2), Exams (P2), Teacher pay (P2), Teacher performance (P2), Promotion (P2), Reports (P2) |
| SuperAdmin | Dashboard · Branches · People · Reports · Chat · More | Everything Admin has + Admins, Transfers, Years, Boards, Consent and data requests |
| Student | Home · Timetable · Classroom · Updates · Me | Exams (P2), Doubts (P2). Fees live inside Me, never on Home or in the main menu |
| Teacher | Today · Timetable · Classes · Doubts (P2) · Me | Leave (P2), My pay (P2, own pay summary only), Announcements (draft, sent for approval) |
| Admin | Dashboard · Students · Teachers · Timetable · More | Attendance, Leave requests, Fees, Content, Announcements (incl. approvals), Setup, Audit log, Enquiries (P2), Exams (P2), Teacher pay (P2), Teacher performance (P2), Promotion (P2), Reports (P2) |
| SuperAdmin | Dashboard · Branches · People · Reports · More | Everything Admin has + Admins, Transfers, Years, Boards, Consent and data requests |
| Parent (M3) | Home · Progress · Fees · Chat · Me | Same five in the side nav; the active child is a chip in the header. Leave, data request and PIN open from Me |

Top bar on every screen: title, notification bell with unread count,
avatar menu (profile, settings, report a problem, sign out).
Students with more than one child signed in on the device see the
`AccountSwitcher` in place of the avatar: the active child's initials and
first name; tapping opens a sheet listing each child (name, class, unread
count) plus "Add another child". One tap switches.
A parent saved on the same phone shows in that sheet with a lock: moving
from a child to the parent asks the parent's 4-digit PIN (M3,
`app/(auth)/pin-switch.tsx`); a child with no parent saved sees "Add my
parent". Parent screens use `text-stat` (34/38) for big numbers, `text-stat-sm` (24/30) for page titles and the receipt amount, `text-label` (14/18), `text-badge` (11/18),
`bg-ink` / `text-on-ink` for the selected filter chip, size `18` (72 px)
tiles and width `aside` (380 px) for the web side column.
SuperAdmin also gets a branch picker ("All branches" or one branch) that
filters every list and dashboard; Admin sees their branch name as a
static chip. Year picker appears on staff screens and defaults to the
current academic year; past years are read-only with a banner.

### Key screen layouts

Wireframes are rough: phone first, then what changes on wide screens.

#### All roles: Sign in

```
┌──────────────────────────┐
│        [Logo]            │
│   Tuition centre name    │
│                          │
│  Username                │
│  [ admission / staff no ]│
│  Password           [👁] │
│  [                    ]  │
│  [      Sign in       ]  │  primary, full width
│  Forgot password?        │  (not built yet: needs request-reset)
└──────────────────────────┘
```
Wide (tablet and up): same card centred (`max-w-form`, 400 px) on
`--bg-base`. No sign-up link. Logo (`clients/<id>/assets/logo.png`) and
name come from the client config (white-label). Errors show inline under
the button. Built in Unit 04.

#### Student: Consent (gate)

Full screen, no navigation. Plain-language summary of what data is
collected and why (expandable sections, first open), policy version and
date, fields "Parent / guardian name" and "Relation" (radio: Mother,
Father, Guardian), checkbox "I am the parent or guardian and I agree",
primary button "I agree", ghost "Sign out". Secondary link "Contact the
centre" shows branch phone (added in Unit 10, when the student's branch
is known). Cannot be skipped. Built in Unit 05.

#### All roles: Change password (gate)

Full screen, same frame as sign-in. Heading "Set a new password", one
line of help, "New password" (hint: at least 8 characters), "Type the
new password again", primary "Save password", ghost "Sign out". Built in
Unit 05.

#### Student: Switch child

```
┌──────────────────────────┐
│ Switch child             │
├──────────────────────────┤
│ (A) Aarav · Class 9   ✓  │  active
│ (D) Diya  · Class 6   •2 │  2 unread
├──────────────────────────┤
│ + Add another child      │  opens sign-in, keeps others
│   Sign out Aarav         │
└──────────────────────────┘
```
After a switch, a toast says "Now viewing Diya" and the home screen
reloads. Notifications for a child who is not active show the child's
name first ("Diya: Maths class cancelled"); tapping one switches to that
child.

#### Student: Home

```
┌──────────────────────────┐
│ Hi, Aarav   🔔3   (A)    │
│ Class 9 · CBSE · Morning │
├──────────────────────────┤
│ TODAY                    │
│ ┌ 4:00 PM  Maths  Rm 2 ┐ │  LectureCard: subject, teacher,
│ │ Mr Rao   [Join link] │ │  room or Join button, status label
│ └──────────────────────┘ │
│ ┌ 5:15 PM Science  ✕Cancelled│
├──────────────────────────┤
│ DUE SOON                 │
│ Physics worksheet · Fri  │
├──────────────────────────┤
│ LATEST UPDATES           │
│ Holiday on 25 Dec ...    │
├──────────────────────────┤
│ [ I will be absent ]     │  secondary button
└──────────────────────────┘
 Home  Timetable  Classroom  Updates  Me
```
Wide: two columns (today + due soon left, updates right).
No fee information on Home, ever: no due banner, badge or count. Fees
are only under Me → My fees (decided by the owner, 2026-12-09, so
students do not feel singled out).

#### Student: Classroom → Subject

Subject header, in-screen tabs: Notes · Recordings · Class notes ·
Assignments (· Quizzes P2). Notes rows show file type icon, title, date,
size, tap opens `FileViewer` (signed URL). Recordings play in the
in-app `RecordingPlayer` (embedded YouTube); the link is never shown or
copyable.
Assignment rows show due date and status label (Not submitted, Submitted,
Graded 18/20).

#### Student: Assignment detail

Title, instructions, attached files, due date. Bottom action bar:
"Upload answer" (camera, gallery, file). After submit: file list,
"Submitted on", then teacher's marks and reply when graded.

#### Student: Mark self absent

Date picker (today or future), lecture list for that date with
checkboxes (all ticked), reason (select + text), "Send request". After:
"Request sent. The centre will call your parent." Status shows on Home.

#### Student: Fees

Reached only from Me → My fees. Calm and neutral: no red, no
"overdue" wording, no warning colours.
`FeeSummaryCard`: year's fee, paid this year, balance, next due date.
`InstallmentList`: one row per installment (amount, due date) with Paid
(green) or Pending / Upcoming (neutral grey) status labels. Receipts list: number, date, amount,
mode, "View PDF". No pay button (no online payments); a line "Pay at the
centre's front desk".

#### Teacher: Today

```
┌──────────────────────────┐
│ Today · Mon 14 Dec  🔔   │
├──────────────────────────┤
│ ┌ 4:00 PM  9A Maths ───┐ │
│ │ Room 2 · 32 students │ │
│ │ 2 on leave           │ │
│ │ [Mark attendance]    │ │  primary
│ │ ⋯ Cancel / Reschedule│ │
│ └──────────────────────┘ │
│ ┌ 6:00 PM 10B Maths ✓ Marked
├──────────────────────────┤
│ TO GRADE (7)             │
│ Worksheet 4 · 9A · 5 new │
└──────────────────────────┘
 Today Timetable Classes Doubts Me
```

#### Teacher: Attendance sheet (the most-used screen)

```
┌──────────────────────────┐
│ ← 9A Maths · 4:00 PM     │
│ 30 present · 2 absent    │
│ [All present] [Search ]  │
├──────────────────────────┤
│ 01 Aarav Shah      ✓ P   │  tap row: P → A → Late → P
│ 02 Diya Patel      ✕ A   │
│ 03 Kabir Rao   On leave  │  locked, grey "On leave" label
│ ...                      │
├──────────────────────────┤
│ [   Save attendance   ]  │  sticky; offline queue only if confirmed
└──────────────────────────┘
```
Defaults everyone to Present. Rows sorted by roll number. Large row
height (56). Save shows "Saved" (or "Saved offline, will sync" if offline
attendance is confirmed; open question).

#### Teacher: Class content

Per batch + subject: Notes, Recordings (paste YouTube link, title; the
app checks it is a valid video id),
Class notes, Assignments. "+ Add" opens a sheet: choose type, upload
file (`FileUploader` with progress), title, audience (batch). Grading
queue: list of submissions, open one → file viewer + `GradeForm`
(marks out of N, reply text), next/previous arrows.

#### Teacher: Announcement draft

Teacher writes title, message, optional attachment and picks one of
their assigned batches. Button "Send for approval". The list shows each
post's status: Waiting for approval, Published, Rejected (with the
Admin's reason).

#### Teacher: My pay (Phase 2)

`PaySummaryCard` per month: lectures taken, hours taken (after
cancellations and substitutions), rate, amount, payout status. Read
only. No performance view for teachers.

#### Teacher: Cancel or reschedule

Choose Cancel (reason) or Reschedule (new date/time, room, clash check
result shown live with `ClashWarning`). Confirm dialog says
"32 students will get a notification."

#### Admin: Dashboard

```
┌────────────────────────────────────────────┐
│ Andheri branch ▸ 2026-27        🔍 🔔 (A)   │
├──────────┬──────────┬──────────┬──────────┤
│ Students │ Present  │ Collected│ Dues     │  StatCards
│ 212      │ 87% today│ ₹3,40,000│ ₹1,12,500│  (Fees cards hidden
├──────────┴──────────┴──────────┴──────────┤   if no fee permission)
│ NEEDS ACTION                               │
│ 3 leave requests to decide        [Open]   │
│ 5 students with overdue fees      [Open]   │
│ 2 lectures without teacher today  [Open]   │
│ 2 teacher posts to approve        [Open]   │
│ 4 enquiry follow-ups today (P2)   [Open]   │
├────────────────────────────────────────────┤
│ TODAY'S LECTURES (table: time, batch,      │
│ subject, teacher, room, attendance marked?)│
└────────────────────────────────────────────┘
```
Trends: a Month / Year toggle above the cards. Each StatCard shows the
current value, a small sparkline (last 7 months, or last 5 academic
years) and the change vs the previous period ("▲ 1 pt vs Nov") in
green or red depending on whether up is good (for fees pending, up is
bad). Below the cards, a "Fee collection by month/year" bar chart (one
series, latest bar darker and labelled, hover shows the amount). Data
comes from monthly snapshot views, so years compare cleanly.
Phone: StatCards in a 2×2 grid, the chart full width, then "Needs action".

#### Admin: Students list → Student profile

List/table with search (name, admission no, phone), filters (class,
batch, status, fee status). Row: name, admission no, batch, fee status
label. Primary action "+ Admit student".
Profile: `PersonHeader` (name, admission no, batch, status, call parent
button), tabs: Overview · Attendance · Fees · Content activity ·
Consent · History. Menu: change username, reset password, transfer (SuperAdmin),
deactivate, delete (confirm dialog: "Hidden now, can be undone for 30
days, then personal details are removed"). Same menu on teacher
profiles.

#### Admin: Admit student (stepper)

1. Student and parent: username (typed, checked live), name, DOB, class, board, medium, parent name,
   relation, phone, email, address.
2. Batch: pick batch (shows seats used vs room capacity).
3. Consent: "Paper consent received" checkbox + form number (required).
4. Fee: the batch's two installments (amount and due date each,
   pre-filled from the batch fee), discount / scholarship with reason,
   opening due if carried over. Live summary: each installment and the
   total for the year.
5. Review and create: shows the username and that login details will
   be emailed to the parent. Success screen offers "Record first payment".

#### Admin: Timetable editor

Wide screens: week grid per batch (rows = time slots, columns = days),
drag or click empty slot → sheet with subject, teacher, room, meeting
link, repeats weekly until date. Clash check runs as you choose and
blocks save with a clear message ("Room 2 is used by 10B Science at
4:00 PM"). Room capacity warning is a warning, not a block. Phone: day
list with "+ Add lecture". Desktop-first, but every editing task must
also work on a phone (decided 2026-12-09).

#### Admin: Leave requests

Master-detail on wide screens. Card: student, dates, lectures affected,
reason, parent phone with "Call" button (tel: link), call note field,
Approve / Reject. Realtime: new requests appear without refresh, with a
push alert.

#### Admin: Fees

Tabs: Dues · Payments · Batch fees. Dues table: student, batch,
installments due, amount due, overdue days, last payment; filter overdue. "Record payment" (`PaymentForm`):
student search, amount (`MoneyField`), mode, reference, date, preview of
which installment it clears (oldest first), then confirm. Result: receipt number
(for example PUNE/2026-27/0001),
"Email sent", "View PDF". A payment row menu has "Reverse" (reason
required, confirm dialog) instead of edit.
"Send fee reminder": Admin picks students on the Dues tab (one, several
or all pending), sees a preview of the message, and sends. This is the
only way a student or parent is told about a pending fee: a push and an
email to the parent, worded politely ("Installment 2 of ₹12,500 is
pending. Please pay at the front desk."), plus one item in the
student's notification inbox. The app never sends fee reminders on its
own. Each reminder is logged on the student's fee history.

#### Admin: Announcements composer

Title, message, optional attachment, `AudiencePicker` (All / Branch /
Class / Batch / Teachers only / Students only), send now or schedule
for a date and time (decided 2026-12-09), preview of how many people will receive it.
Second tab "Waiting for approval": teacher drafts with Approve, Edit
then approve, or Reject (reason). The Dashboard's "Needs action" list
shows the count.

#### SuperAdmin: Cross-branch dashboard

Branch picker set to "All branches". StatCards are totals; below them a
branch comparison table: branch, students, attendance today, collected
this month, dues, overdue count, open leave requests. Click a branch to
filter the whole app to it. Same Month / Year trend cards and chart as
the Admin dashboard, totalled across branches, plus per-branch
sparklines in the comparison table.

#### SuperAdmin: Admin account and permissions

Username field (all create forms: student, teacher, admin): typed by
the Admin; may be pre-filled with a suggestion; checked as you type
("Available" / "Already taken, try another"). Person pages have "Change
username" in the menu (Admin with Accounts switch, SuperAdmin).

Create admin: name, username, email, branch, preset (Branch manager,
Front desk, Academic coordinator) then fine-tune `PermissionSwitches`
(Fees, Teacher pay, Accounts, Academics, Enquiries, Reports,
Announcements), each with a one-line explanation.

#### All roles: Chat (M4, canvas page "Chat", `design/canvas/ChatApp.dc.html`)

- **List** (`/{student,teacher,staff}/chat`, inside the shell): search
  pill, filter chips All · Unread n · Favourites · Groups (ink when on),
  approvers' yellow "n group requests" card, a teacher's own waiting or
  rejected requests, rows (48 px avatar in role colour or group icon,
  name, role tag for one-to-one chats, time in accent when unread,
  preview with "You:" or "Name:", star/mute/pin marks, yellow unread
  pill, grey when muted), yellow "New chat" button bottom right.
- **Conversation** (`/chat/[id]`, full screen without tabs on phones):
  header (back, avatar, title, members or role · branch, ⋮), messages on
  the subtle background, mine yellow on the right with double ticks (blue
  when read by everyone), others white on the left (in groups with
  avatar and "Name · Role"), day dividers, yellow-soft system lines,
  photo (228 × 152), document card, link card; composer (attach, pill
  input, yellow send). When sending is not allowed a bar says why
  (blocked with Unblock, left the group, not allowed).
- **Menu** (⋮, card under the top-right corner): info, media, favourite,
  pin, mute, then export, clear, exit/block, report, delete. Destructive
  ones ask in a bottom sheet first (canvas wording).
- **Info** (`/chat/[id]/info`): 96 px avatar hero, Media card with up to
  4 thumbnails, switches (favourite, pin, mute), members with "Group
  admin" (group admins also get Add members and Rename; tap a member to
  remove) or groups in common, the danger list in red.
- **Media** (`/chat/[id]/media`): segmented Media n · Links n · Docs n.
- **Chat reports** (staff, More → Chat reports, `/staff/chat-reports`;
  no canvas board, so it follows Problem reports): search with an
  Open/Handled filter, cards (avatar, "Name reported a chat with …",
  last copied message, time, status label). One report
  (`/staff/chat-reports/[id]`, opened by the `chat_report` notification):
  back, a card with reported by / chat with or group / when, the copied
  messages (avatar, name, role tag, time, text), the note that it is a
  copy, and Mark handled or Reopen.
- **New group** (`/chat/new-group`; `/chat/[id]/add` to add members):
  who-you-can-add card, picked people strip, people by role with
  checkboxes (locked rows greyed), Next, then name and members, the
  approval note for teachers, "Create group" or "Send for approval".
- **Sheets**: New chat (New group row, people with role tags, locked
  rows), Group requests (Approve/Reject, Decided), Share (Document,
  Photo, Link), link entry, confirmations. `ChatSheet` is the canvas
  bottom sheet on phones and a centred dialog on wide screens.
- Tablet and desktop: the list (360 px) on the left and the open chat on
  the right inside the shell; info, media and new group open full screen.
- Tokens added for chat: `bg-ink`/`text-on-ink` (ink chip; shared token set, with `text-on-ink-muted` and the `onInk`/`onInkMuted` tones),
  `max-w-bubble` 276, `w-chat-list` 360, `w-photo`/`h-photo` 228 × 152.

### Empty, loading and error states

- Empty: illustration-free (icon + one line + one action), e.g. "No
  notes yet for Maths. Your teacher will add them here."
- Loading: skeleton cards matching the layout.
- Error: `ErrorState` with "Try again"; permission errors say "You don't
  have access to this. Ask your branch admin."
- Offline: banner "You're offline. Showing data from 10:42 AM."
