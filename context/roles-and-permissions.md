<!-- Copied 2026-12-24 from the Claude Doc "Roles and permissions for the tuition SaaS" (https://claude.ai/artifact/RZkkLesL5LtooQVzXuwFHa). The doc is the source; this copy is for the build. -->


# Roles and permissions for the tuition SaaS

2026-12-24 · @curvaxure


## Short answer

For tuition centres only, use nine roles in two sets: four for your company (you as platform owner, Support, Sales and onboarding, Billing) and five inside each centre (Centre head, Office staff, Teacher, Student, Parent). Every student and every parent gets a login, and a student without a phone switches to their own account on the parent’s phone. Inside each centre, keep the roles fixed, give the Centre head about 12 policies instead of a wall of checkboxes, make office staff the only role with adjustable permissions, and work out branch and batch limits from the data. A small set of child-safety and money rules stays fixed for every centre.


## Roles for tuition centres and your company

The app now serves tuition centres only, from solo tutors to tuition centres with several branches. It needs nine roles in two sets: four for your company and five inside each centre.


### Your company

| Role | Can do | Sees student data |
|---|---|---|
| Platform owner (you) | Plans and prices, all centres, platform settings, your own staff | Only counts, unless a centre grants access |
| Support | Fix a centre’s setup, reset logins | Only after the Centre head allows it for a set time; every visit logged |
| Sales and onboarding | Create trial centres, help with setup, track trials | No |
| Billing | Subscriptions, invoices, refunds, failed payments | No |

At launch you would likely hold all four yourself; separating them matters once you hire. Across all centres you see counts, not names: students against the plan limit, active logins, last activity and payment status.


### Each tuition centre

| Role | Who and what | Login |
|---|---|---|
| Centre head | The centre’s owner (SuperAdmin on the current screens): plan, branches, staff, policies | Always |
| Office staff | Front desk or accounts, only in bigger centres (Admin on the current screens) | Added by the Centre head when needed |
| Teacher | Teaches batches; one phone number works across several centres | Always |
| Student | Every enrolled student; the main account for classes, homework, quizzes, doubts and results | Always |
| Parent | Each student’s parent or guardian: fees, attendance, results and leave | Always; switches with the child's account on a shared phone |

A solo tutor is Centre head and Teacher in one login.


### Students with and without a phone

- Every student gets a student login, so homework, quizzes and doubts work the same way for everyone.
- A student without a phone signs in on a family phone. One phone can hold several profiles, such as a parent and two children, with a switch between them.
- Every family also gets a parent login. The parent sees each child’s fees, attendance and results and can apply for leave. On a shared phone, parent and child switch between their accounts without signing out.
- Your plans count enrolled students, so every student costs the same with or without a phone, and parent logins stay free.


## What changes when the app becomes SaaS

In the custom app, one owner’s rules were the rules. In a SaaS product, the same code serves a solo tutor, a two-teacher centre and a tuition centre with five branches, and each runs differently. The permission design now has to answer four new questions.

-  you (the platform owner) set the outer limits for everyone; each centre’s Centre head decides inside them. Neither can decide the other’s part.
-  some rules protect children, money and each centre’s own data from other centres. These are product guarantees, not settings.
-  a solo tutor has no staff and wants zero setup; a large tuition centre has a front desk, an accountant and coordinators in each branch and wants fine control. One fixed set of roles will fit neither well.
-  finer control is something larger customers pay for, so some permission features become plan features.

There is also a new layer above the Centre head: your own platform team (support, billing, sales). Their access to a centre’s data needs its own rules, because centres will ask who at your company can see their students.


## How other products do it

Almost every product ships a few fixed roles with sensible defaults, then lets the customer adjust them, and the amount of control grows with the plan. Where a person can act (which centre, branch or batch) is kept separate from what they can do. Teachmint and Classplus publish no help pages on staff permissions that I could find; Teachmint’s user management page only lists Teacher, Student, Admin, Principal, Owner and Parent as choices on its demo form.


### Education products

| Product | How permissions work | What to borrow |
|---|---|---|
|  (tuition centres) | Separate Teacher and Staff tabs set defaults for each type; a person’s own Permissions tab can override them. Lesson rights come in steps: view, then edit details and attendance, then change date and time. Prospects can be “assigned only” or “all”. | Closest to your market. Defaults per role, per-person override, and stepped access levels instead of dozens of checkboxes. |
|  (class businesses) | No formal roles. Each area (attendance, billing, students, staff and so on) is Full, Partial or No access, with Partial opening individual switches. Default permissions apply to new staff; “Reset to default” fixes old ones. | Three-level access per module is quick to set and easy to read. |
|  (education ERP, India) | Each employee gets privileges chosen by an admin or anyone with Manage Users. Student and parent privileges are preset and can’t be edited. | Lock the family-facing roles; make only staff configurable. |
|  (teaching platform) | Predefined role templates at account, programme and class level. Each module has an on/off switch plus checkboxes; risky “power” permissions are marked P and linked permissions show a link icon. Roles can’t be deleted and Super admin can’t be edited. | Module switch plus detail checkboxes, power-permission markers, dependencies, an owner role nobody can weaken. |
|  | Four fixed roles: teacher, student, guardian, administrator. No custom roles. The admin sets  such as who may create classes (anyone, pending and verified teachers, or verified teachers only) and whether teachers may invite guardians. | Fixed roles plus a handful of centre-wide policy switches covers most needs. |
|  | Built-in roles have default permissions that admins switch on or off. A permission can be locked so sub-account admins can’t change it, and child accounts inherit from the parent. Customers add roles like Department Chair or . | Locking: head office sets a rule once and branches can’t loosen it. |
|  | A role is a bundle of capabilities assigned in a context (site, category, course, activity). Each context can override a capability with Allow, Prevent or Prohibit; Prohibit can’t be undone lower down. Teachers can only “safe override” roles below them. | Very powerful but famously hard to administer; useful mainly for the idea of context and of a no-override setting. |
|  | Roles map people into security groups that hold the privileges. Access is either system-wide (whole district) or location-wide (only the buildings the person works at). | Same split you need: what you can do, and in which branch. |


### General SaaS products

| Product | How permissions work | What to borrow |
|---|---|---|
|  | Fixed tiers: Primary Owner, Owners, Admins, Members, Guests. More system roles on Business+; fully , and they can be limited to some workspaces. | Custom roles as a top-plan feature. |
|  | A few workspace roles (Owner or Admin, Member, Guest). Linear has no custom workspace roles; team owners manage only their team. Notion teamspaces can tighten workspace rules but not loosen them. | Small, fixed role sets scale to large companies when scope is handled separately. |
|  | Six stepped roles from Read to Admin, each described by who it’s for. Custom roles only on Enterprise Cloud. | Stepped levels with one-line “recommended for” descriptions. |
|  | Default roles (Advisor, Staff, Team lead). Custom agent roles on Enterprise plans, built by cloning a role and editing; agents can’t change their own role. | Clone a template to make a custom role; nobody edits their own access. |
|  | A minimal profile per user, then permission sets added for each job, bundled into groups, with “muting” to remove one item for a person. | Additive bundles avoid a new role for every combination, but this is built for large companies with a full-time admin. |


## Every approach, compared

These are not either/or: real products combine three or four. Approaches 1 to 7 decide what a role can do; 8 to 10 decide which records; 11 to 14 shape how changes are made and sold.

| # | Approach | How it works | Good | Bad | Suits |
|---|---|---|---|---|---|
| 1 | Fixed roles | Each role’s rights are written into the product. Nobody can change them. | Zero setup, easy to support and test, no misconfiguration. | Every centre must work your way; you get endless “can teachers also…” requests. | Solo tutors, small centres |
| 2 | Fixed roles plus centre policies | Roles stay fixed, but the Centre head answers a short list of workflow questions, such as “Can teachers edit attendance?” with a safe default. Google Classroom’s “who can create classes” is this. | Covers most real differences with 10 to 20 clear switches. | Only handles differences you predicted. | Everyone |
| 3 | Editable role templates | Built-in roles come with default checkboxes that the Centre head can switch on or off for the whole role (Canvas, Toddle). | Familiar, flexible, still only five roles. | Long checkbox lists; owners switch on things they don’t understand. | Centres with office staff |
| 4 | Per-person overrides | A role’s defaults, changed for one person (Teach ‘n Go, Fedena). | Handles the odd exception, such as one senior teacher. | Hard to audit; nobody remembers why a person is different. | Small teams with exceptions |
| 5 | Custom roles | The Centre head clones a role and builds a new one, such as Accountant or Coordinator (Zendesk, Slack Enterprise). | Matches any org chart. | Most setup work, most support load, and new features need a decision for every custom role. | Large centres with many branches |
| 6 | Permission sets | Small bundles (Fees desk, Exams, Reports) are added to a person on top of a minimal role (Salesforce). | No role for every combination of duties. | Abstract for non-technical owners. | Large centres with a full office team |
| 7 | Stepped access levels | Each module is None, View, Edit or Full (Class Manager, GitHub). | Readable at a glance; one control per module. | Can’t express “refund but not waive fines” unless a step is split. | Everyone, as the way to show 3 and 5 |
| 8 | Scope | A role applies only within a branch, a batch or assigned students (PowerSchool location-wide, Moodle contexts, Canvas sub-accounts). | Separates where from what, so roles don’t multiply per branch. | Needs clean data on who belongs where. | Centres with branches |
| 9 | Rules on attributes (ABAC) | Decisions use facts at the time: who created it, its status, the hour, days since the lecture. Example: “teacher may edit attendance within 24 hours of their own lecture”. | Expresses time limits and ownership without more roles. | Rules are harder to explain on a settings screen and harder to test. | Everyone, behind the scenes |
| 10 | Relationships (ReBAC) | Access follows links in the data: parent of this student, teaches this batch, enrolled in this class (Google Zanzibar). | Natural for education, where nearly everything is “my child” or “my batch”. | Needs a clear data model; heavy if built as a full engine. | Everyone, behind the scenes |
| 11 | Plan gating | Which modules and which customisation features exist depends on the plan (Slack, GitHub and Zendesk keep custom roles for the top plan). | Turns control into revenue and keeps small plans simple. | Customers resent paying to fix a missing basic permission. | You, as the seller |
| 12 | Approval instead of yes or no | A third setting, “needs approval”: the person can request and office staff approve (your teacher announcements and teacher leave already work this way). | Lets owners say “yes, but” safely; matches how Indian coaching offices work. | Adds steps and a queue someone must clear. | Centres with office staff |
| 13 | Locks and guardrails | Some settings can’t be loosened lower down (Canvas locking, Moodle Prohibit), and some are fixed by you for every customer. | Protects children, money and data even from careless owners. | Too many locks feel rigid. | You, for safety |
| 14 | Temporary access and support access | Time-limited rights, such as a substitute teacher for one lecture, or your support team viewing a centre only with its permission, all logged. | Covers real gaps without permanent rights. | Needs expiry and logging. | Everyone |


## What research and standards say

The research points to a mix: roles for what a person does, relationships and scope for which records, and a few attribute rules for conditions like time limits.

-  NIST’s model, published as the standard ANSI/INCITS 359-2004 and revised in 2012, rests on one idea: roles are stable while people come and go, so “controlling all access through roles simplifies the management and review of access controls” (). It adds role hierarchies (a senior role inherits a junior one) and separation of duty, where conflicting duties can’t sit with one person. Separation of duty matters for fees: the person who records a payment shouldn’t also be able to quietly reverse it.
-   defines access decided “by evaluating attributes associated with the subject, object, requested operations, and, in some cases, environment conditions”. In your app that covers rules like “only within 24 hours” or “only their own lecture”.
-  Google’s  describes one system that stores access lists for Calendar, Drive, YouTube and others, handling millions of checks a second. You don’t need that machinery, but the idea fits education: access follows “parent of”, “teaches”, “enrolled in”.
-  The  asks for least privilege, deny by default, checks on every request on the server, and logging. It says attribute and relationship models “should typically be preferred” for apps, partly because they handle multi-tenant setups better.
-  AWS’s  warns that a user can be “authenticated and authorized, and still access the resources of another tenant”. Keeping centres apart is its own control, never a permission an owner can switch.
-  When access must be limited to particular records, pure roles multiply (“Office staff of Branch A”, “Teacher of Batch 11-B”). The usual fix is to keep roles generic and put the branch or batch in the data instead (; a vendor, so read with that in mind).


## How to decide what goes to which role

Run every action through five questions in order and stop at the first yes. The answer tells you whether the action is fixed, a policy, a staff permission or a plan feature.

-  Then it’s a guardrail: fixed for every customer, and nobody can loosen it. Example: a parent sees only their own child; a fee receipt can be reversed but never deleted.
-  Then it’s built into the role and always on. Example: a teacher grades their own batch’s work; a student submits an assignment.
-  Then it’s a centre policy with a safe default. Example: who marks attendance, whether teachers can move their own lecture.
-  Then it’s an office staff permission, given through presets. Example: the front desk records fees, the coordinator builds the timetable.
-  Then it’s a plan feature. Example: custom roles, office staff limited to some branches, exports.

Three habits keep the result safe and simple:

-  Fees: record, refund, waive fine, reverse. Mark each as view, change, delete, money or personal data, because the last three carry the risk.
-  a new feature is off for every role except the Centre head until someone decides, and each switch says what it allows.
-  recording a payment and refunding, reversing or waiving are separate permissions, so a busy centre can give the front desk one and not the other.


## Recommended model for this app

Use five layers: fixed guardrails, plan limits, a short list of centre policies, fixed roles with office staff presets, and scope worked out from the data. The Centre head gets switches, but switches about how the centre works, not a wall of checkboxes.

A solo tutor never sees layers 3 and 4 beyond the defaults; a tuition centre with branches uses all five.


### Five roles stay fixed, and only office staff are adjustable

-  always has everything and can’t be weakened, as in Toddle. Every centre keeps at least one, and handing ownership over needs a confirmation.
-  is the only role with a permission screen. Each module shows as None, View, Edit or Full, with money split out (record versus refund, reverse, waive). The Centre head picks a preset and can adjust it; the top plan can save custom presets such as Counsellor or Exam desk.
-  have no checkboxes. Their differences between centres go through centre policies, because those are whole-centre workflow choices, and family-facing roles touch child safety (Fedena locks them for the same reason).
-  A solo tutor is Centre head and Teacher at once; an owner who teaches gets the Teacher view for their own batches.


### Centre policies replace most permission switches

Each policy is a question with two or three answers, and where it fits, a middle answer of “needs approval”. That middle answer is how most coaching offices already work: teachers draft, the office approves. The full list is in the next section.


### Scope comes from the data

Each office staff member is assigned one or more branches and sees only those. A teacher who works in two branches sees only their own batches in each. Students and parents see only themselves and their children. Nobody sets these by hand, so there’s no “Staff of Branch 2” role to maintain.


### Your own team gets separate roles

Your company’s four roles are in the role map at the top. None of them sees student data by default. Support can open a centre only after its Centre head grants time-limited access, and the visit is logged where the Centre head can see it. This is the answer centres will want when they ask who at your company can see their students.


### Why this and not the others

-  would push every centre into one way of working, and larger tuition centres won’t accept that.
-  (Moodle style) would bury solo tutors in setup and multiply your support work. Slack, GitHub and Zendesk all keep custom roles for their top plan.
-  are hard to audit. Temporary access, such as a substitute who gets a batch for one day, covers the real exceptions and expires on its own.


## What is fixed, what the Centre head switches, what the plan decides

About 9 rules are fixed for everyone, 12 are centre policies, and the rest of the office’s work is split across four office staff presets. Defaults below follow what the current screens and earlier decisions say; where they disagree, the default is the safer choice.


### Fixed for every centre

| Rule | Why it’s fixed |
|---|---|
| No one ever sees another centre’s data, including your own staff without a time-limited grant | Separate control from permissions, as AWS warns |
| A parent sees only their own children; a student sees only themselves | Child safety and privacy |
| No parent or adult outside staff can message a student who isn’t their own child | Child safety |
| A minor’s account stays locked until consent is recorded, on the paper form at admission or by a parent in the app | Consent rules for children’s data |
| Fee payments are reversed or refunded with a reason, never deleted | Money records must add up |
| Changes to permissions, fees, marks and attendance always go in the audit log, which can’t be switched off | Lets the owner check what happened |
| Nobody can change their own permissions, and the Centre head can’t be weakened | Stops self-promotion and lock-outs |
| Any message can be reported, and reports reach the Centre head and office staff | Safeguarding |
| Deleted people are hidden for 30 days, then their contact details are removed while fee and marks records stay | Data protection with records kept |


### Always part of the role

-  add notes, links, assignments and quizzes; grade; answer doubts; enter marks for their own batches; apply for leave; see own pay.
-  see own classes, content and results; submit work; take quizzes; ask doubts.
-  see each child’s progress, attendance, results and fees; apply for and withdraw a child’s leave; make data requests.
-  branches, office staff and their presets, centre policies, academic years and boards, moving people between branches, consent and data requests, plan and billing.


### Centre policies (the Centre head’s switches)

| Policy | Choices | Default |
|---|---|---|
| Who marks and edits attendance | Office staff only; teacher for own lectures within a set number of hours; teacher any time | Office staff only |
| Students mark themselves absent in advance | Off; on, as a leave request the office approves | Off |
| Teachers cancel or move their own lecture | Off; needs approval; allowed | Needs approval |
| Teachers send announcements to their batches | Off; needs approval; allowed | Needs approval |
| Teachers create chat groups | Off; needs approval; allowed | Needs approval |
| Students create chat groups | disabled | Off |
| Students message other students | Off; | Off |
| Parents message other parents | Off;  | Off |
| Parents message their child’s teachers directly | Off; on | On |
| Classmates see each other’s doubts without names | Off; on | On |
| Teachers see other teachers’ content in the shared library | Own subjects only; all | All |
| Fee alerts shown to students | Off; on | Off |


### Office staff presets

Each row is a permission the Centre head can still switch per staff member. “Full” includes delete and archive.

| Permission | Front desk | Accountant | Academic coordinator | Branch manager |
|---|---|---|---|---|
| Enquiries and admissions | Full | View | View | Full |
| Students and parents: add, edit, deactivate | Edit | View | View | Full |
| Teachers: add, edit, assign batches | View | View | Edit | Full |
| Attendance and teacher login times | Edit | — | Edit | Full |
| Timetable and substitutes | View | — | Full | Full |
| Syllabus, content library, exams, results, report cards | View | — | Full | Full |
| Student and teacher leave approval | Full | — | Full | Full |
| Announcements and approving teacher posts | Full | — | Full | Full |
| Fees: record payments, send reminders | Edit | Full | — | Full |
| Fees: refund, reverse, waive fines, set discounts | View | Full | View | Full |
| Teacher pay | View | Full | - | Full |
| Reports and exports for their branches | — | Fees only | Academics only | Full |
| Branch setup: batches, rooms, holidays, fee plans | — | Fee plans | Batches, rooms, holidays | Full |

With these settings, only the Accountant, the Branch manager and the Centre head can refund, reverse or waive, while the front desk that records payments can only view refunds. That keeps recording and reversing money with different people, the separation of duty from the NIST model.


### Decided by plan

This split is a suggestion for you to price.

| Control | Small plan (solo tutor) | Middle plan (centre with staff) | Top plan (multi-branch centre) |
|---|---|---|---|
| Centre policies | Yes | Yes | Yes |
| Office staff accounts and presets | One staff member, full rights | Presets, adjustable | Presets plus saved custom presets |
| Office staff limited to some branches | Single branch | Yes | Yes |
| Approval steps | Fixed defaults | Choose per policy | Choose per policy |
| Temporary access for substitutes | — | Yes | Yes |
| Audit log | Last 30 days | Last year | Full history and export |


## The 10 open questions, settled

All ten come from the . Under this model, nine become centre policies or office staff permissions (one of them gains a fixed child-safety rule too), and one is handled by letting a person hold two roles.

| Open question | Settled as | Screen change |
|---|---|---|
| Can teachers change attendance? | Policy “Who marks and edits attendance”, default office staff only, matching the earlier decision. The 24-hour rule becomes one of its answers. | Teacher’s Today screen shows “Attendance opens” only when the policy lets teachers mark. |
| Can students mark themselves absent? | Policy, default Off. When on, the student’s mark is a leave request the office approves, so it never conflicts with parent leave. | Student lecture screen keeps “only a parent can apply” unless the policy is on. |
| Which office staff permissions are real? | One list: the 13 rows of the office staff presets table, used on both the staff switches screen and the Add staff screen, with the four presets. | Merge the two screens’ lists. |
| Does a teacher need approval to cancel or move their own lecture? | Policy, default Needs approval. | Lecture detail shows “Request change” instead of “Cancel” when approval is needed. |
| Can office staff see Reports? | Office staff permission “Reports and exports”, limited to their branches. | Reports opens with the office staff bottom bar and the branch filter fixed to their branches. |
| Should parents chat with other parents and other students? | Other students: never. Other parents: off, as set in the policy table. | Parent’s new chat list shows staff and their child’s teachers only. |
| Should students make chat groups? | Off, as set in the policy table. | Hide New group for students by default. |
| Can the Centre head answer doubts or add content directly? | The Centre head already has every office staff right in every branch, so content needs no switching. Answering doubts belongs to the Teacher role, which an owner who teaches also holds. | Drop the need to go through Branch tools for content; doubts appear only if the Centre head is also a teacher. |
| Who approves student leave? | Office staff permission “Student and teacher leave approval”, in the Academic coordinator and Branch manager presets. Not tied to Academics. | Leave requests go to every office staff member in that branch with this permission. |
| Does Teacher pay need its own switch? | Yes. It is money and salary data, so it is its own permission, in the Accountant preset only. | Add it to the merged list. |


## Choices only you can make

- Which controls go in which plan. The split above is a starting point, and it depends on your prices and plan names, which are still placeholders.
- The defaults for the 12 centre policies, above all parents messaging teachers directly (On here) and teachers moving their own lecture (Needs approval here).
- The four office staff preset names and contents, and whether custom presets launch on day one or later.
- Whether to allow per-person overrides at all. I suggest not, and offering temporary access for substitutes instead.
- Whether your support team may open a centre’s data with the Centre head’s time-limited permission, and for how long.

- Whether switching from the child’s account to the parent’s needs a PIN, so a child can’t see fees or approve their own leave.
- Which of your company’s four roles you need at launch, and when Support may first open a centre’s data.


## Sources

All pages read on Dec 22, 2026. Teachmint and Classplus publish no staff-permission help pages that I could find.

- Education products: , , , , , , , , , , 
- SaaS products: , , , , 
- Standards and research: , , , , , 
