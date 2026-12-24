# S04 Design tokens from the canvas

SaaS plan unit S04 (2026-12-24). Reference: `design/canvas/` (every board
of the SaaS canvas and the parent boards) and `design/canvas/shared.css`
(the canvas stylesheet).

## Rules

- Colours were already the canvas palette (white + #FFDA08 look).
- Added: radii `lg` 12, `xl` 14, `card` 18, `sheet` 24; type `hero`
  26/32 and `display` 28/34; Inter 800 (`font-extrabold`); spacing 1.5
  (6px) and 3.5 (14px); heights 13 (52) and 19 (76); `border-ink`.
- Button: rounded-xl, px-5, bold label, lg size 16px, optional right icon.
- TextField: left icon, label 14/18 semibold, min height 52, rounded-xl,
  1.5px border, focus border ink (and a ring on the web).
- Screens use tokens only, never raw colours.

## Decisions

- The canvas is the source for sizes; where a board and the stylesheet
  disagree, the stylesheet's component spec wins.
