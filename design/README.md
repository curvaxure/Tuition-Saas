# Design reference

`canvas/` is a copy of every board of the SaaS design canvas
("Tuition SaaS product design", https://claude.ai/artifact/4bPGfKZBPHcmhpJgX7f7fK),
plus the parent boards (P-*, W-P-*) from https://claude.ai/artifact/GHdybhscx16oZ8RE5wixz9,
copied 2026-12-24. The owner asked for the app to match these pixel for pixel.

- `canvas/shared.css`: the stylesheet every board links (tokens, components).
- `canvas/canvas.json`: which page each board belongs to and its title.
- Prefixes: Auth-/W-SignIn (sign in), S- student, T- teacher, A- admin
  (Office staff), SA- SuperAdmin (Centre head), P- parent, W- web versions,
  W-Site- marketing website, Signup/Onboard, Billing, W-P-(Dashboard,
  Institutes, Plans, Coupons, Revenue, Support, Tickets) platform console,
  Chat-/ChatApp chat, X- shared states.
- Phone boards are 390 x 844, web boards 1280 wide.

These files are reference only: they are never bundled into the app.
