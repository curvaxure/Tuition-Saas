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
- **Policies** are read from `app_settings` key `policies` (jsonb), the
  key M5 (centre policies screen) writes: `teacherGroups`
  (`off`/`approval`/`allowed`), `studentGroups` (bool),
  `studentsMessageStudents` (bool), `parentsMessageParents` (bool),
  `parentsMessageTeachers` (bool). Missing keys use the roles doc
  defaults above.
- **Per person, per chat:** pin, favourite, mute, clear (messages before
  now disappear for me), delete chat (leaves my list until a new message
  arrives; clears it), block (direct only: neither side can send; the
  blocker sees "You blocked X" with Unblock), exit group (system line;
  can't send; history stays readable).
- **Read status:** each member's `last_read_at`. My message shows grey
  double ticks once sent and blue ticks when every other current member
  has read it. Unread count = messages from others after
  `max(last_read_at, cleared_at)`. Opening a chat marks it read.
- **Report** (guardrail "any message can be reported"): the last 5
  messages are copied into `chat_reports`; the Centre head and the office
  staff of the reporter's branches get an inbox notification
  (`chat_report`). Nobody in the chat is told. A review screen is not in
  this unit (suggestion in the tracker).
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

- pgTAP `59_chat.test.sql`: who may message whom per role and policy;
  direct chat made once per pair; send (member only, blocked, left,
  pending group, file rules, rate limit); unread and read ticks; clear,
  delete and reappear; teacher group needs approval, approver rules,
  reject; group admin add/remove/rename, last admin leaves; report
  notifies staff; push rows (muted, sender, blocked skipped); file
  visibility; other centre sees nothing; realtime topic policy.
- Jest: list filters and search, unread badge, conversation renders
  every message kind with ticks, composer sends and attaches, new chat
  sheet with locked rows, new group (approval note for teachers),
  requests sheet approve/reject, info toggles and danger actions.
- Live check on web (phone width and desktop) as Centre head, office
  staff, teacher and student, light and dark, long names.
- Phone, tablet, desktop widths; `npm run check` passes; code map rerun.

## Findings

(Filled in as the unit is built.)
