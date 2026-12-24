# Dashboard API

`GET /api/dashboard` requires authentication and `DASHBOARD_VIEW`. Responses use `{ "data": ... }` and share a request reference instant (`asOf`) and `timeZone` (`Asia/Yangon`). Unauthorized sections are omitted.

- Admin: members, attendance, subscriptions, classes and finance.
- Receptionist: members, attendance, subscriptions and classes.
- Accountant: finance only.
- Trainer: booking counts and popularity for their linked trainer's upcoming classes only. A user without a linked trainer receives an empty class result. The existing class-schedule route does not grant Trainer access, so the scheduled-class count is omitted.

`members.registered` counts member records. `members.active` counts distinct active members with an active subscription whose nullable start/end bounds include `asOf`, following gym check-in eligibility. Occupancy counts distinct members with open attendance, including stale entries. Subscription `expiringMembers` counts distinct eligible active members whose subscription ends between the start of the current Yangon day and the end of the seventh following day, but has not already expired at `asOf`. `followUps` contains at most ten subscription records in end-time/ID order and `hasMore` indicates further records; a member may appear more than once. Class metrics include scheduled classes starting after `asOf`; booked rows are ranked by count descending, name ascending, and ID ascending. Popularity contains at most three rows; `otherBookings` covers the rest.

Finance is currently `{ "status": "unavailable", "total": null, "monthly": null, "currency": "MMK", "reason": "PAYMENT_RECONCILIATION_UNAVAILABLE" }`. It is not a verified zero. Existing settlement paths can change the original status, record partial installment timestamps inconsistently, and do not establish an auditable refund amount/time. These records do not reliably support all-time and monthly cash-received totals. No payment workflow has been changed.

Database count results are checked for safe integer representation. Subscription and class IDs are serialized as strings. Queries are parameterized and use aggregate SQL; follow-up and popularity results are bounded. No indexes are added. Existing single-column indexes may not be adequate at scale; evaluate representative query plans before proposing a migration.
