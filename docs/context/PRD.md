# Product requirements — OTM Gym

Official source: O Technique Myanmar, Gym Subscription Management System, Final Project Assignment, pp. 1–18, 28–32. The original PDF contains personal information and is retained separately, not in this repository. This is a readable requirements baseline, not a declaration that features are implemented. See [Business rules](BUSINESS_RULES.md) for behavioral constraints and [Project state](PROJECT_STATE.md) for delivery status.

## Product and scope

Replace fragmented paper and Excel records with one staff-operated web application for managing members, subscriptions, payments, attendance, staff, classes and operating costs. The system must prevent expired access, track outstanding balances, avoid overbooking and report actual income accurately.

- Assignment period: 1–31 December 2026; five-person team, Batch 3 + 4.
- Users: Admin (system manager), Receptionist (front desk), Trainer (assigned classes), Accountant (finance).
- Members do not log in. Staff perform actions on their behalf. No additional login roles.
- Deliver separate React frontend and Node.js/Express backend connected by REST APIs and MySQL. No hard-coded frontend business data.
- Complete all six Must Have modules first, then Should Have, then Bonus. Bonus cannot substitute for incomplete mandatory features.

## Functional requirements

| ID / module | Priority | Required behavior and acceptance |
|---|---|---|
| M01 Dashboard (p. 7) | Must | Total members, active/expired subscriptions, monthly income, today's attendance and important summaries such as upcoming expirations and outstanding balances. Summary API uses database aggregates; role-specific visibility. Values match database records; local page displays within 3 seconds. |
| M02 Member Management (p. 8) | Must | Add, list, view details, edit, delete/deactivate; search/filter by name, phone, status. Validate name, phone and email. Preserve members with subscription history by deactivation; inactive members absent from active list. New members appear immediately. |
| M03 Membership Plan Management (p. 9) | Must | Create, edit, delete/deactivate and list available plans with duration and price. Positive duration and price; used plans cannot be hard deleted. Provide at least three example plans for demonstration. |
| M04 Subscription Management (p. 10) | Must | Assign valid plan to member, set start/end, derive end from duration, track Pending/Active/Expired, renew and view history. Reject disallowed overlaps; renewal creates a new record. |
| M05 Payment Management (p. 11) | Must | Record subscription payments, history, full/partial payments, outstanding balance and Unpaid/Partial/Paid status. Search by date/member and report by date range. Totals reconcile with actual records. |
| M06 Attendance Management (p. 12) | Must | Check eligibility, check in/out, view history and filter by date. Reject expired access, duplicate open check-ins and checkout without check-in, subject to the documented exception rule. |
| M07 Staff Management (p. 13) | Should | Add/edit/view/deactivate staff; store name, phone, email, position and joining date; assign one of four roles through a role selector. Deactivated staff cannot log in; role changes take effect immediately. |
| M08 Trainer Management (p. 13) | Should | Manage trainer profile, contact, specialty, bio and status; assign trainers to gym classes. Display assigned trainer; reject inactive trainer assignment. |
| M09 Class Schedule & Booking (p. 14) | Should | Create named dated/timed classes, assign trainer, set capacity; staff book for members, view/cancel bookings and see remaining seats. Reject duplicate/full bookings; cancellation releases seat. |
| M10 Equipment Management (p. 15) | Bonus | Manage inventory, quantity, condition (Good, Needs Repair, Out of Service), last/next maintenance dates; filter by condition. No negative quantity. |
| M11 Discount & Promotion (p. 16) | Should | Create promotions, percentage/fixed discount and validity dates; apply eligible promotion to subscription, calculate final price and preserve applied discount. Reject expired/invalid promotions and negative final price. |
| M12 Notification & Reminder (p. 17) | Should | In-app notifications, approaching expiration (assignment uses seven days), successful payment and booking events; list and mark read. Show subscriptions with fewer than seven days remaining; exact boundary policy to confirm. |
| M13 Expense Management (p. 18) | Bonus | Manage operating expenses and categories; record amount/date/description, search/filter, monthly report with income, expenses and net profit. Count actual payments only once, not subscription price. |

Some Burmese text did not extract reliably. A Burmese reader should verify the source wording and boundaries before treating this English summary as complete.

## System-wide acceptance

Apply RBAC, business rules, validation and secure error handling to every implemented module. Demonstrate all four roles. Wrong password returns 401, forbidden access 403, invalid input 400 with clear message, missing record 404. See [Architecture](ARCHITECTURE.md) for security and technical requirements.

## Submission checklist

- Working frontend and backend runnable locally following README instructions; all mandatory workflows demonstrated against real database data.
- Use case diagram, ERD with keys/cardinalities, runnable SQL schema and sample data, table descriptions and constraint rationale.
- API documentation (required by assignment even for a full-stack team), business rules with selected policies, role-permission matrix, test cases/results, README and presentation slides.
- Individual developers complete assigned work, understand and explain their code and database design; no copying other students' projects. Use GitHub for version control if taught.
- Demo member → subscription → payment → attendance; explain ERD, authentication/RBAC, at least two business rules, invalid input and denied access. Suggested presentation/demo 15 minutes and viva 10 minutes, subject to supervisor adjustment.

Team extensions are not automatically assignment requirements. See [Modules](MODULES.md) and [Project state](PROJECT_STATE.md). Do not invent features or declare completion from schema presence alone.
