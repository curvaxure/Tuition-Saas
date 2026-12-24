# 38 My profile and profile photo

Owner request (2026-12-14): every person (SuperAdmin, Admin, teacher,
student) has a My profile page with their photo and their own details.

## Rules

- **Photo:** anyone signed in can add, change or remove their own photo
  (JPEG, PNG or WebP; files area `avatar`, no branch, key
  `people/avatar/{id}.{ext}`). Without one, the default picture is shown:
  their initials on the accent circle. Changing or removing a photo
  soft-deletes the old file. Only `set_my_avatar()` sets
  `profiles.avatar_file_id`.
- **Who sees a photo:** the person, the SuperAdmin, and Admins and
  teachers of a branch the person belongs to (`can_see_avatar`). Other
  students never see a student's photo.
- **Deleted or anonymised:** the photo is removed with the person
  (trigger `profiles_drop_avatar`).
- **Details are read-only** (`my_profile()`): name, username, branch;
  students also see admission number, class and batch, admitted on, date
  of birth, age, school, phones, parent details and address; staff see
  date of birth, age, address, contacts and joining date; teachers their
  subjects. Admins' switches are not listed. A note says who changes them: the
  branch admin (students and teachers) or the SuperAdmin (Admins).
- **Staff date of birth and address** (`profiles.date_of_birth`,
  `address`; students keep theirs in `students`) are set with
  `set_person_info`, from the teacher and Admin add and edit forms by whoever may edit that person. Anonymising clears them.
- **SuperAdmin:** has nobody to ask, so edits their own name, contacts,
  date of birth and address from "Edit my details" on the profile.

## Layout

- The photo is changed and removed from the three-dot button at the
  card's top right.
- Identity card: photo, name, role chip, username. Details grouped under
  short headings (students: Studies, Personal, Parent or guardian; staff:
  Personal, Contact, Work). Two columns on wide screens, with Studies or
  Work under the identity card; no explanatory text beyond
  who to contact for changes.

## Where

- `/student|teacher|staff/profile`, inside the app frame (side nav or
  tabs stay; no branch or year pickers): from the avatar menu, and
  "My profile" on the student and teacher Me tab.
- The photo shows in the top bar, the student account switcher and the
  Admin's student profile header (`PersonAvatar`, cached by file id).
