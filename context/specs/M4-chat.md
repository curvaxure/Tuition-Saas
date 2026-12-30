# Unit M4: Chat

SaaS module M4 (see `context/saas-plan.md`). Depends on S02 (tenancy),
Unit 09 (files), Unit 12 (notifications and push). Branch
`feat/saas-chat`, merged into `feat/saas-build` by the lead session.

## Goal

WhatsApp-style chat inside each centre: one-to-one chats and groups,
text, photos, documents and links, read ticks, unread counts, push
notifications, no voice or video calls. Who may message whom follows
the roles doc ("Tuition SaaS roles and permissions", guardrails and
centre policies). Phone and web, matching the Chat page of the SaaS
design canvas (`design/canvas/ChatApp.dc.html` and the `Chat-*`,
`*-Chats` boards).

## Decisions

- **Where:** a Chat tab for every role (`/student/chat`, `/teacher/chat`,
  `/staff/chat`; parents get theirs with M3). The conversation, info and
  media screens are `/{section}/chat/[id]`, `/{section}/chat/[id]/info`,
  `/{section}/chat/[id]/media`; new group is `/{section}/chat/new-group`.
  Phone: list and conversation are separate screens (canvas boards).
  Tablet and desktop: the list on the left (360 px) and the open chat on
  the right, the same components (no separate web boards in the canvas).
- **Kinds of chat:** `direct` (two people, one per pair, made on the first
  "Start a chat") and `group` (a name, members, group admins).
- **Kinds of message:** text (up to 4,000 characters), photo (file area
  `chat`, JPEG/PNG/WebP, optional caption), document (any type the file
  service allows, 10 MB), link (URL plus optional title), and system lines
  (created, approved, joined, added, removed, left, renamed). No editing
  or deleting for everyone in this unit.
- **Who may start a chat with whom** (`chat_can_message(a, b)`, same
  centre, both active):
  - Centre head: anyone in the centre.
  - Office staff: Centre head, office staff and teachers of the centre;
    students (and parents) of their branches.
  - Teacher: Centre head, office staff and teachers of the centre;
    students who are in one of their current batches (and their parents,
    if "Parents message their child's teachers directly" is on).
  - Student: office staff of their branch, teachers of their batches;
    other students of their branch only if "Students message other
    students" is on (default off). Never the Centre head (canvas: locked
    row "Students can't message a SuperAdmin").
  - Parent (M3): Centre head, office staff of the child's branch, the
    child's teachers (policy, default on), their own child; other parents
    only if "Parents message other parents" is on (default off); never
    another student (guardrail). Until M3 adds the parent role,
    `chat_parent_children()` returns no children.
  - A direct chat stays usable while either side may message the other,
    so a student can answer the Centre head who wrote first.
- **Groups:** Centre head and office staff create groups that open at
  once. Teachers per policy "Teachers create chat groups"
  (off / needs approval / allowed; default needs approval). Students per
  "Students create chat groups" (default off: New group hidden). Parents
  never. Every member must be someone the creator may message. The group
  belongs to the branch most of its students are in, else the creator's
  first branch; approvers are the Centre head and office staff of that
  branch with the Announcements permission (it covers "approving teacher
  posts"). A rejected request shows on the teacher's list for 7 days.
- **Group admins** (the creator; the approver does not join): rename,
  add members (same rules), remove members. If the last group admin
  leaves, the longest-standing member becomes admin.
- **Policies** come from `public.centre_policy(key)` (M5, table
  `centre_policies`) through `chat_policy(key)`, which falls back to the
  roles doc defaults while M5 is not merged: `teacher_chat_groups`
  (`off`/`approval`/`allowed`, default `approval`), `student_chat_groups`
  (`off`), `students_message_students`, `parents_message_parents` (`off`),
  `parents_message_teachers` (`on`). Review note (2026-12-24): switched
  from an `app_settings` key to M5's function and keys.
- **Per person, per chat:** pin, favourite, mute, clear (messages before
  now disappear for me), delete chat (leaves my list until a new message
  arrives; clears it), block (direct only: neither side can send; the
  blocker sees "You blocked X" with Unblock), exit group (system line;
  can't send; history stays readable).
- **Read status:** each member's `last_read_at`. My message shows grey
  double ticks once sent and blue ticks when every other current member
  has read it. Unread count = messages from others after
  `max(last_read_at, cleared_at)`. Opening a chat marks it read.
- **Sending** (fix 2026-12-30, e2e RW-5): a message shows "Sending" until
  the server answers, then the server's copy replaces it. It is sent even
  when the device says it is offline, so it fails at once instead of
  waiting in a paused mutation; a network failure shows "Not sent. Tap to
  try again." and is sent again by itself when the connection returns (web
  online event), when the app comes back to the front and every 30 s. Any
  other refusal waits for the tap. Each try sends the same client id, and
  `chat_send` keeps one message per client id, so a retry never doubles it
  (`usePendingMessages`). Unsent messages live in the open conversation
  only.
- **Report** (guardrail "any message can be reported"): the last 5
  messages are copied into `chat_reports`; the Centre head and the office
  staff of the reporter's branches get an inbox notification
  (`chat_report`, it opens `/staff/chat-reports/<id>`). Nobody in the
  chat is told. Each report keeps the reporter's branches then
  (`branch_ids`) and is open or handled (`status`, `closed_by`,
  `closed_at`).
- **Chat reports screen** (staff, More → Chat reports): list with an
  Open/Handled filter and search; one report shows who reported which
  chat, when, the copied messages with names and roles, and Mark handled
  or Reopen. The Centre head sees every report; office staff see reports
  whose reporter was in one of their branches (`chat_can_review`).
  Functions: `chat_report_list(status, id)`, `chat_set_report_status(id,
  closed)`.
- **Export:** the app builds a text file of the messages I can see
  (photos and documents as their names) and shares or downloads it.
- **Realtime:** Supabase Broadcast from the database, one private topic
  per person (`chat:<user id>`, read only by that person, a policy on
  `realtime.messages`). Events `message`, `read`, `conversation` carry ids
  only; the app refetches through the RPCs. Invariant 9 is narrowed for
  chat: a student (or parent) holds the subscription only while a chat
  screen is on screen; elsewhere they get push and the unread count on
  focus. Staff and teachers subscribe while signed in.
- **Push:** each message queues one push per member who is not the
  sender, has not muted the chat, has not left, has a push token and is
  not blocked (`chat_push_outbox`, not the inbox: chats never fill the
  notification inbox or email). `dispatch-notifications` sends both
  outboxes; a new push row wakes it at once (at most every 2 seconds),
  pg_cron retries every minute. Title: the group name or the sender's
  name; body: "Sender: text" in groups, "Photo"/"Document · name" for
  files. Tapping opens the chat.
- **Files:** area `chat`, no branch (key `chat/{id}.{ext}`); a file is
  seen by its uploader and by members of the chat its message is in
  (after their clear point). One message per file.
- **Limits:** 60 messages a minute per person, groups up to 256 members,
  group name 1-60 characters.
- Error hints (`raise ... using hint`), prefixed so they never clash with
  other units: `chat_not_member`, `chat_not_allowed`, `chat_blocked`,
  `chat_left`, `chat_pending`, `chat_policy_off`, `chat_members`,
  `chat_name`, `chat_body`, `chat_file`, `chat_link`; P0429 for the rate
  limit.

## Verify when done

- pgTAP `75_chat.test.sql`: who may message whom per role and policy;
  direct chat made once per pair; send (member only, blocked, left,
  pending group, file rules, rate limit); unread and read ticks; clear,
  delete and reappear; teacher group needs approval, approver rules,
  reject; group admin add/remove/rename, last admin leaves; report
  notifies staff and opens the report, branch staff see and close it,
  other branches and students cannot; push rows (muted, sender, blocked skipped); file
  visibility; other centre sees nothing; realtime topic policy.
- Jest: list filters and search, unread badge, conversation renders
  every message kind with ticks, composer sends and attaches, new chat
  sheet with locked rows, new group (approval note for teachers),
  requests sheet approve/reject, info toggles and danger actions; chat
  reports list, detail, mark handled and reopen.
- Live check on web (phone width and desktop) as Centre head, office
  staff, teacher and student, light and dark, long names.
- Phone, tablet, desktop widths; `npm run check` passes; code map rerun.

## Findings (2026-12-24)

- Migration `20261224150100_chat.sql`: the five tables (tenant tables),
  `chat_*` functions, `chat_my_abilities`, the realtime topic policy,
  file area `chat` (upload rule, key, `files_select` clause, the two
  `files` checks), push outbox with `claim_chat_push`,
  `finish_chat_push` and `kick_chat_push` (insert trigger, throttled,
  plus a pg_cron job). Applied locally; pgTAP `75_chat` 87 checks pass and
  the whole suite (1,335 checks in 58 files) passes, apart from the
  three date checks in `28_late_fines_refunds` and `50_net_collections`
  that fail on any branch after 18:30 UTC (UTC date against IST date).
- `realtime.send` from a postgres-owned helper (`chat_broadcast`, listed
  in `internal.cross_centre_functions`) works on the local stack; a
  failure never blocks a send.
- `dispatch-notifications` also sends chat pushes (typecheck passes).
- App: `src/services/chatApi.ts`, `watchChat` in `realtimeService.ts`,
  `src/features/chat/*`, routes `app/chat/*` and `app/{student,teacher,
  staff}/chat.tsx`, Chat phone tabs per the canvas, `ChatRealtimeBridge`
  in the root layout; staff Chat reports (`app/staff/chat-reports/*`,
  More item). Jest: 19 chat tests pass.
- Not done here: a tab badge (suggestion in the tracker). Parents' screens wait for M3 (rules are in place).
- No browser could run in the build session, so the screens were not
  looked at by eye; the live check at three widths and in dark mode is
  still to do.
