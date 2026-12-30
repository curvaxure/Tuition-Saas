# S06: price per student (2026-12-30)

Owner decision (2026-12-30): "we are chaning the pricing model to per
student basis". This changes the existing plans, billing, console,
website and Razorpay handling; nothing was rebuilt.

## Rule

- Each plan keeps its monthly and yearly price columns, the 14-day trial
  and the features, branch, staff and storage limits. The two prices now
  mean **price per student a month** and **price per student a year**,
  before GST. They stay empty until the owner fills them in Console >
  Plans; the app shows "[YOUR PRICE]".
- A centre pays the price per student times its **billed students**:
  active students who have not left, at least 1
  (`internal.billed_students(centre)`, built on `internal.centre_usage`).
- Paid plans (not internal, not custom) have no student cap
  (`student_limit` null), so adding students never hits the limit page on
  them. The trial keeps its 300-student limit. Enterprise stays custom.

## Database (`20261230000100_per_student_pricing`)

- `internal.monthly_value` (console revenue and MRR) multiplies by billed
  students.
- `billing_quote` returns `price_per_student_paise`, `billed_students` and
  the total in `price_paise`.
- `my_billing` returns `billed_students` and `next_amount_paise` (the next
  bill for the current cycle, or null without a price).
- `billing_checkout_context` returns `quantity`.
- `billing_quantity_of(centre)`, backend only, for the webhook.
- pgTAP `93_per_student_pricing` (16 tests).

## Razorpay

- Each Razorpay plan's amount is the price **per student**; the
  subscription `quantity` is the student count.
- `billing-checkout` creates or changes the subscription with today's
  count.
- `razorpay-webhook`, after a paid `subscription.charged`, compares the
  subscription's quantity with `billing_quantity_of` and, when they differ,
  sets the quantity for the next cycle (`schedule_change_at: cycle_end`,
  no customer notice). A failure is logged and tried again at the next
  charge.
- Nightly sync (reviewer fix): cron `billing-quantity-sync` at 20:15 UTC
  (01:45 India time) calls `kick_billing_quantity_sync()`, which wakes the
  `billing-quantity-sync` Edge Function with the dispatch secret. It pages
  through `billing_quantity_drift(after, limit)`: active or past due
  centres on a paid plan, with a subscription, not cancelled, whose
  billed students differ from `centres.billed_quantity`. For each it sends
  the count for the next charge (`schedule_change_at: cycle_end`; a
  waiting downgrade is sent again with its Razorpay plan so it stays) and
  records it with `billing_note_quantity`. A refused centre keeps its old
  count and is tried the next night. Checkout and the webhook record the
  count they send too.
- So every bill, monthly or yearly, counts the active students of the
  night before it.

## App

- Plan and billing: the price reads "₹X per student a month" and a second
  line gives the bill, "₹Y a month for your N students".
- Change plan: plan cards show the price per student; the summary shows the
  total due and a line "₹X per student, for your N active students".
- Console > Plans: the fields read "Price per student a month" and "Price
  per student a year".
- Website pricing: "per student a month", billed for active students; the
  limit box reads "Any number of students"; the add-on card is replaced by
  "Your bill follows your students".
