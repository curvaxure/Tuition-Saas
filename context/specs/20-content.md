# Unit 20: Content (notes, recordings, class notes)

## Goal

Teachers share study material with the batches they teach: notes
(files), lecture recordings (unlisted YouTube videos, played inside the
app) and class notes (what was covered in a lecture). Students of the
batch read them in Classroom. Admins see and correct everything in their
branch.

Split:

- **20a (backend):** `notes`, `recordings`, `class_notes`; file area
  `content`; `can_post_content`, `can_edit_content`,
  `can_view_content_file`; `save_note`, `save_recording`,
  `save_class_note`, `delete_content`, `content_subjects`,
  `content_list`, `youtube_id_of`. pgTAP `21_content.test.sql`.
- **20b (staff):** teacher Classes (`/teacher/classes`: their batches and
  subjects) and the subject page with Notes · Recordings · Class notes,
  add / change / delete; Admin Content (`/staff/content`, branch and year
  from the top bar). Class note card on the teacher's lecture page.
- **20c (student):** Classroom (`/student/classroom`: subjects of their
  batch) and the subject page (read only), `RecordingPlayer`.

Assignments join the subject page in Unit 21.

## Decisions (taken 2026-12-11 as the recommended options while the owner was away; change any of them)

- **Who posts:** teachers with an assignment (current or upcoming) for
  that batch and subject; Admins of the branch with the Academics switch;
  the SuperAdmin. **Who reads:** the same people as the lecture
  (`can_see_lecture`): students of the batch, its assigned teachers, the
  author, Admins of the branch, the SuperAdmin.
- **Who changes or deletes:** the author while they still teach it, and
  Academics Admins. A class note may also be changed by the lecture's
  own teacher (for example a substitute).
- **Three tables**, as in the data model. Content belongs to one batch
  and one subject (no "all batches" posting: a teacher posts again for
  each batch, so a batch never sees another batch's material by
  mistake).
- **Note** = title, optional description, one file (PDF, image, Word,
  PowerPoint, Excel; 10 MB; the existing file checks). Replacing the
  file soft-deletes the old one.
- **Recording** = title, YouTube link or id, optional lecture of the
  same batch and subject. Only the 11-character video id is stored;
  `youtube_id_of` accepts watch, youtu.be, shorts, embed and live links.
  The app plays it with the privacy-enhanced embed
  (`youtube-nocookie.com`) and never shows the link or a copy button.
  Anyone who gets the link outside the app can still watch an unlisted
  video (owner's decision: stay on YouTube).
- **Class note** = text (up to 4000 characters) and/or one file (a photo
  of the board), one per lecture, written after the lecture starts (not
  for cancelled lectures). Written from the lecture page; changed from
  either place.
- **No push or inbox item** for new notes or recordings (assignments in
  Unit 21 get one). Students see new material when they open Classroom.
- **Deleting is soft** (`deleted_at`, hidden at once; its file too).
  Past academic years are read-only (existing guard).
- **Offline notes** (download for reading without internet) are Phase 3,
  not in this unit.
- Error hints: `text` (validation), `file` (not your upload, already
  used, or wrong branch), `youtube` (not a YouTube link), `lecture`
  (wrong lecture, not started or cancelled).

## Findings

- 20a: 41 pgTAP tests passed in the first dry run. Pushing it broke
  three older test files. One was a real bug: the new `files_select`
  policy was rebuilt from the Unit 09 version and lost the Unit 18
  clause that lets a student open their own receipt PDF. Fixed forward
  by `…1200_content_files_fix` (students' receipts were hidden on
  staging for a few minutes). Lesson: when replacing a policy, take the
  latest version (`grep` all migrations) and dry-run every test file
  that touches the table. The other two (`11_files`, `20_org_logo`)
  counted every organisation-logo file and broke on the leftover staging
  logo; they now hide existing logos inside the test transaction and
  filter by the test SuperAdmin.
- 20b: `content_subjects` also returns the branch (`…1300`): uploads
  need it and students cannot read batches of other roles' tables.
  Generated types mark every RPC argument as a string; arguments without
  a SQL default must still be sent as null (leaving one out does not
  find the function), so `contentApi` passes a typed `SQL_NULL`.
- 20b: the edit (pencil) button sat inside the row's button, which is
  invalid HTML (React warned about nested buttons on web). It now sits
  beside the row.
- 20b/c: added `react-native-webview` (in Expo Go, no rebuild). The
  phone player is a small HTML page with the privacy-enhanced iframe and
  a page origin (YouTube refuses embeds without one, error 153); it
  only allows the embed's own address, so "Watch on YouTube" and the
  logo do nothing (checked on Android). On web the iframe is sandboxed
  without popups or top navigation for the same reason. YouTube's own
  player still shows a copy-link button and the video id is in the page
  for anyone who looks: the owner accepted that a shared unlisted link
  can be watched.
- 20b/c checked on web (phone, tablet, desktop; light and dark; no
  sideways scroll): Rahul uploaded a PDF note, the YouTube link check
  refused a Vimeo link, he added a recording and wrote a class note from
  last night's lecture; Ishaan (PUNE26003) saw all three, played the
  recording and never saw the link; Priya saw every batch and subject
  of the branch. Android: the student Classroom, subject page and the
  player (plays inside the app). Staging keeps this test content
  (Mathematics, 9 State Evening).
- Dev environment: after installing the package the emulator received
  damaged bundles (random characters missing: "Objct",
  "ObjectdefineProperty"), while the same bundle fetched on the PC was
  valid. Loading through `adb reverse tcp:8081 tcp:8081` and
  `exp://localhost:8081` fixed it; use that instead of 10.0.2.2.
