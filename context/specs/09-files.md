# Unit 09: Files on R2

## Goal

Private file storage for the whole app: a `files` table, short-lived
signed links issued by the `sign-file-url` Edge Function, `fileService`
in the app, the `FileUploader` and `FileViewer` components, and the
branch logo upload wired into setup (SuperAdmin → Branches). Notes,
assignments, submissions, receipts and report cards reuse this in their
own units by adding an "area".

Split in two (a migration before the UI that uses it):

- **09a (backend):** migration (`files`, permission helpers, upload
  functions, logo functions), pgTAP tests, the `sign-file-url` function,
  `src/services/fileService.ts`.
- **09b (screens):** `FileUploader` (pick, compress images, progress),
  `FileViewer` (image inline; PDF and Office files opened by the
  system), logo upload and preview on the branch editor.

## Staging setup (owner, done)

- Bucket `tuition-staging` (APAC), private: no public development URL,
  no custom domain. Default 7-day abort rule for unfinished multipart
  uploads.
- Secrets `R2_ACCOUNT_ID`, `R2_ACCESS_KEY_ID`, `R2_SECRET_ACCESS_KEY`,
  `R2_BUCKET` on the Supabase project; never in the app.
- CORS: GET and PUT with `content-type` from `http://localhost:8081`.
  Add the staging web URL when it exists. Native apps need no CORS.
- Profile photos (2026-12-14): area `avatar`, images only, no branch,
  `people/avatar/{id}.{ext}` (see specs/38-profile.md).
- Security audit M2 (2026-12-14): upload links can be made create-only
  (`If-None-Match: *`), so a link cannot be reused to swap a checked
  file. Off until the owner adds `if-none-match` to the bucket's CORS
  AllowedHeaders; then set the Supabase secret
  `R2_UPLOAD_NO_OVERWRITE=on` (no redeploy needed).

## Design

- **Flow (upload):**
  1. The app asks `sign-file-url` `{ action: 'upload', area, branch_id,
     mime_type, size, name }`.
  2. The function calls `begin_upload()` as the caller. It checks the
     permission for the area and branch, the type and size, and inserts
     a `pending` row with a new object key. The function signs a PUT URL
     (10 minutes) whose signature covers the `Content-Type`.
  3. The app PUTs the bytes straight to R2 (progress shown).
  4. The app asks `{ action: 'confirm', file_id }`. The function checks
     the object with a HEAD request: it must exist, be at most 10 MB and
     have the declared type. Then `finish_upload()` (service role only,
     so a caller cannot claim a size) marks the row `ready` with the real
     size. A bad object is deleted from R2 and its row removed.
  5. The feature attaches the file id to its record (for logos
     `set_branch_logo()`).
- **Flow (view):** `{ action: 'view', file_id, download? }`. The function
  reads the row as the caller, so the `files` select policy is the
  permission check, and signs a GET URL (2 minutes since 2026-12-31,
  was 10; R2L-4). `download` adds a `Content-Disposition: attachment`
  with the original name. A signed link cannot be taken back, so a file
  deleted after a link was handed out stays reachable until the link
  expires; the app asks for a new link each time it opens a file and
  treats a link as fresh until 20 s before it expires.
- **Key layout:** `{branch_id}/{year_id}/{area}/{uuid}.{ext}` for areas
  tied to a year; `{branch_id}/{area}/{uuid}.{ext}` for logos (no year).
  The extension comes from the type, never from the user's file name.
- **Types and size** (decided 2026-12-09): PDF, JPG, PNG, WebP, DOC,
  DOCX, PPT, PPTX, XLS, XLSX; at most 10 MB; images compressed on the
  device first. Logos: JPG, PNG or WebP only.
- **Areas:** only `logo` now. Each later unit adds its area to the check
  constraint and to `can_upload_file()` / `can_view_file()`; unknown
  areas are refused.
- **Logo:** the SuperAdmin uploads (same as the other branding writes);
  staff of the branch can view it. `branding.logo_file_id` points at the
  file; `logo_key` is kept in step for the receipt PDF (Unit 16).
  Replacing or removing a logo soft-deletes the old file row.
- **Organisation logo** (decided 2026-12-11, owner): one logo for the
  whole organisation (area `org_logo`, no branch: `files.branch_id` is
  null only for this area; key `org/logo/{uuid}.{ext}`), kept in the
  one-row table `org_branding` and set with `set_org_logo()`
  (SuperAdmin). Every staff role can view it. A branch logo is optional
  and, when set, replaces the organisation logo on that branch's
  receipts (`receipt_for_pdf` falls back branch → organisation). Setup →
  Branches shows an "Organisation logo" card above the list; the shared
  `LogoField` draws both. Tests: `20_org_logo.test.sql` (17); live
  check on staging (upload without a branch, Admin refused, Admin can
  view). Left on staging: the 1×1 test PNG as organisation logo.
- **Abuse limits:** at most 30 uploads started per person per hour
  (`rate_limited`); pending rows are only visible to the person who
  started them.
- **Audit:** `files` rows are audited like every business table.

- **Deleted content** (2026-12-31, R2SEC-2 / R2L-4): `delete_content()`
  soft-deletes a note or class note and its file row; `restore_item('note')`
  (30 days) brings both back. The daily job `queue-deleted-files`
  (`queue_deleted_content_files()`, 21:15 UTC) queues the objects of
  notes and class notes deleted more than 31 days ago in
  `internal.purge_files` (listed once in `internal.content_file_purges`,
  which also stops a restore of that file), and `purge-files` deletes
  them from R2. The rows stay, never served again. Tests:
  `95_e2e_round2.test.sql`.

## Out of scope (follow-ups)

- Removing objects from R2 for other soft-deleted rows (a replaced note
  file or logo, a profile photo, chat files) and for uploads never
  confirmed. Until a sweep covers them they stay in the bucket.
- Offline download of notes (Phase 3).

## Tests

- pgTAP (`11_files.test.sql`): who may begin an upload per area, type
  and size checks, key shape, rate limit, pending rows hidden from
  others, `finish_upload` refused for `authenticated`, logo set and
  replace (old row soft-deleted), staff of another branch cannot see
  the logo file.
- Jest: the function's pure parts (`_shared/files.ts`: input schema,
  type to extension), `fileService` (upload order: sign, PUT, confirm;
  errors mapped to `AppError`).
- Real check on staging (owner approval): upload a logo as the
  SuperAdmin, view it, confirm an oversize object is refused, from web
  and Android.

## Findings

- 09a (2026-12-11): applied and deployed to staging with the owner's
  go-ahead. 22 pgTAP tests; 28 live checks with the seed accounts all
  pass: CORS answers only `http://localhost:8081`; R2 refuses a PUT
  whose type differs from the signed one (403); a changed link and the
  bare object URL are refused; Admin and teacher of the branch can view
  the logo, a student cannot; an Admin cannot upload a logo.
- R2 accepts a PUT larger than the declared size (the size is not part
  of the signature). The confirm step catches it: over 10 MB the object
  is deleted and the row removed (checked live with 10 MB + 1 byte).
- The signer is our own (Web Crypto, about 100 lines) instead of a
  package: no extra dependency in Deno or the app, and Jest checks it
  against the AWS documentation example.
- `functionError` and `invoke` moved from `accountsApi.ts` to
  `src/services/functions.ts` so every service calls functions the same
  way; `rate_limited` added to the function error codes.
- 09b (2026-12-11), Android: React Native's `fetch` cannot read the
  resized image's `file://` URI; it returned the text "File not found",
  which was uploaded as the logo and passed the size and type checks.
  Fixed twice: native uploads go through expo-file-system
  (`src/services/fileTransfer.ts`, web version `.web.ts`), and the
  confirm step now reads the first 16 bytes and checks the PDF, image or
  Office signature of the declared type (live check added).
- The branch editor keeps the branch as it was opened, so the logo
  section reads the current branch from the list query; otherwise a new
  logo did not show until the editor was reopened.
- `h-24` / `w-24` / `rounded-lg` are not tokens; added `thumb` (96 px)
  and `preview` (160 px) widths and heights to `tailwind.config.js`.
  A change to the Tailwind config needs the dev server restarted with
  `--clear`.
- Oversized images are always resized; a small one that only gets
  re-encoded keeps whichever is smaller.
- The Android photo picker needs no permission (system picker); the
  iOS photo permission text is in `app.config.ts`.
- Expo Go loads reliably through `adb reverse` (see code-standards).
- Expo Router 58 renamed `unstable_settings.initialRouteName` to
  `anchor`; switched in `app/staff/students/_layout.tsx`.
- The owner set a logo on Kothrud (KOTH) while this was being tested;
  it was left as it is.
- Left on staging by the live check: one soft-deleted logo object and
  one pending row without an object (removed by the future sweep).
