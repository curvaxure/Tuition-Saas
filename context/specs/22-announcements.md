# Unit 22: Announcements

## Goal

One feed for students and teachers. Admins post to a branch, a class or
a batch (the SuperAdmin also to all branches), now or at a set time.
Teachers write for their own batches and an Admin approves first: a
teacher's post is never visible to students before approval
(acceptance criterion 10).

Split:

- **22a (backend):** `announcements` (Realtime), audience functions
  (`in_audience`, `audience_members`, `audience_count`,
  `can_read_announcement`), file area `announcement`,
  `save_announcement`, `decide_announcement`, `delete_announcement`,
  `announcement_list`, `publish_due_announcements` (pg_cron every
  minute). pgTAP `23_announcements.test.sql`.
- **22b (staff):** Admin Announcements (`/staff/announcements`): composer
  with audience picker and reach count, send now / schedule / draft;
  tabs Posts and Waiting for approval (approve, edit then send, reject
  with reason). Teacher Announcements (`/teacher/announcements`): feed,
  plus "My posts" with drafts and their status.
- **22c (feed):** student Updates (`/student/announcements`) and the
  teacher feed: published posts, newest first, attachment.

## Decisions (taken 2026-12-11 as the recommended options while the owner was away; change any of them)

- **Audience** = where × who. Where: all branches (SuperAdmin only), a
  branch, a class of a branch (every batch of the class) or a batch.
  Who: everyone, students only or teachers only. "Teachers of a class or
  batch" means teachers with a current assignment there; "teachers of a
  branch" means the branch's staff list. Admins are not in feeds (they
  see every post of their branch on the Announcements screen).
- The audience is worked out **when the post goes out**: a student who
  joins the batch later still sees it in the feed (the feed checks the
  audience as it is now) but got no notification.
- **Who posts:** Admins with the Announcements switch for that branch;
  the SuperAdmin anywhere. **Teachers:** one of their batches, students
  only, always through approval. Teachers cannot schedule.
- **States:** draft → (teacher) pending → published or rejected (with a
  reason, 3-300 characters); (Admin) draft → published or scheduled →
  published. A rejected post can be fixed and sent again. Published
  posts cannot be edited; an Admin may delete one (it leaves feeds;
  notifications already sent stay).
- **Schedule:** 5 minutes to 60 days ahead; pg_cron publishes within a
  minute of the time.
- **Notifications:** publishing → every recipient (`announcement`:
  inbox always; push and email unless they muted announcements in
  Settings). Sent for approval → the branch's Announcements Admins
  (`announcement_pending`). Rejected → the teacher
  (`announcement_rejected`).
- **Attachment:** one optional file (the usual types, 10 MB), visible to
  whoever can read the post.
- Error hints: `audience`, `publish_at`, `decided`, plus `text`, `file`,
  `reason_required`.

## Findings

- 22a: 40 pgTAP tests passed in the first dry run (with the four other
  test files that touch `files`). The dry run caught that
  `22_assignments` counted every audit row, so it failed once staging had
  real assignments from the 21 live check; it now counts test users'
  rows only.
- 22b/22c screens: `src/features/announcements/` (Composer, AnnouncementsScreens,
  parts), routes `app/{staff,teacher,student}/announcements.tsx`. Staff and
  teachers get live updates; students do not (invariant 9: students hold no
  Realtime subscription), so Updates refreshes when it is opened.
- A teacher with one batch writes for it without picking. Composer shows how
  many people the audience reaches now.
- **Posts to all branches cannot have an attachment**: uploads need a branch
  (`begin_upload`). The composer says so. Change later if wanted.
- Live check on web (staging): Rahul wrote two posts (one with a PDF) and
  sent them for approval; Priya saw "Waiting for approval (2)", rejected one
  with a reason, used "Edit then send" on the other (changed to the batch's
  teachers: reaches 1 person), scheduled a third and deleted it. Rahul saw
  "Sent" and "Not approved" with the reason and "Fix and send again".
  PUNE26003 saw neither post (web and Android). Phone and desktop, light and
  dark: no sideways scroll, no page errors.
- **Not checked live: approving a post to students.** The seed students of
  9 State Evening (Rahul's only batch) have `@example.com` parent emails, and
  publishing emails the audience. Muting them needs PUNE26001 to change the
  seed password, and the CLI refuses a direct database write on this project
  without the owner's confirmation. Approve and the student feed are covered
  by pgTAP (23_announcements) and the screen tests.
- Staging keeps two test posts by Rahul ("Unit 22 check: …": one sent to
  teachers, one rejected).
