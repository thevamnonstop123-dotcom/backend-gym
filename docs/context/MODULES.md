# Module ownership and integration

This document is the coordination map for a five-person full-stack team. Each owner implements both frontend and backend for their assigned module. Requirements and priorities are in [PRD](PRD.md); permissions and invariants are in [Business rules](BUSINESS_RULES.md). Dependencies below describe required integration relationships, not a claim that every endpoint exists.

## Ownership and boundaries

| Module | Owner (known) | Depends on / supplies |
|---|---|---|
| Auth, RBAC, users and roles | Thomas | Provides authentication and permissions for every module |
| M01 Dashboard | Confirm | Reads members, subscriptions, payments, attendance; role-specific summaries |
| M02 Member Management | Confirm | Supplies member identity and status to subscriptions, attendance and booking |
| M03 Membership Plans | Baka | Supplies available plans, duration and price to subscriptions |
| M04 Subscription Management | Confirm | Members, plans, promotions, payment state; supplies entitlement/history |
| M05 Payment Management | Confirm | Subscription balance and transaction records; supplies actual receipts to reports/dashboard and events to notifications |
| M06 Attendance Management | Confirm | Member status and subscription eligibility; supplies attendance counts |
| M07 Staff Management | Thomas | Users/roles; supplies staff lifecycle and trainer relationship |
| M08 Trainer Management | Confirm | Staff/trainer identity; supplies active trainers to schedules |
| M09 Class Schedule & Booking | Confirm | Trainers, members; supplies booking/capacity and notification events |
| M10 Equipment Management | Linlin | Auth/RBAC; supplies equipment inventory and maintenance |
| M11 Discount & Promotion | Baka | Supplies eligible discount to subscription pricing; may generate announcements |
| M12 Notification & Reminder | Confirm | Subscription dates, payment and booking events; relevant recipients |
| M13 Expense Management | Linlin | Expense categories and recording user; supplies expenses to reports |
| Payment / financial reports | Linlin (report endpoints) | Payment owner supplies authoritative transaction data; expense module supplies operating costs |
| Daily Pass Plans | Baka | Existing team extension; coordinate guest, payment and attendance policy |
| History & Analytics | Baka | Reads historical subscription/payment data; preserve independently of Linlin's reports |

Registration, Subscription and Payment implementation are teammates' responsibilities, not Thomas's assigned features. Confirm remaining owners with the team rather than invent names or allocate tasks from this table.

## Main end-to-end workflow

1. Staff logs in with an authorized role.
2. Create or select a member; select an active membership plan.
3. Create a subscription using approved dates, overlap and promotion rules.
4. Record full or partial payment; update settlement status and balance according to the approved policy.
5. Evaluate attendance eligibility; record check-in and checkout.
6. Reflect the same source records in dashboard, history and financial reports; notify appropriate recipients.

Other workflows: staff → trainer → class schedule → member booking → cancellation/attendance; expense category → expense → monthly profit report. These workflows cross ownership boundaries and require integration testing.

## Known backend route surface

The 15 December integration checkpoint mounted only the foundation, Baka and Linlin prefixes listed below. The working tree documented on 23 December additionally mounts the membership lifecycle, subscription, payment, receipt, trainer, booking and attendance routes. Verify `src/app.js` and route files when changing mounts.

| Owner / area | Mounted API prefixes (current working tree) |
|---|---|
| Foundation / Thomas | `/api/auth`, `/api/health`, `/api/roles`, `/api/staff`, `/api/trainers`, `/api/users` |
| Membership / Baka and integration | `/api/plans`, `/api/membership-plans`, `/api/membership-settings`, `/api/members`, `/api/daily-pass-plans`, `/api/promotions`, `/api/history-analytics` |
| Subscriptions, payments and receipts | `/api/subscriptions`, `/api/payments`, `/api/receipts`, `/api/daily-passes` |
| Project11 / classes and attendance | `/api/gym-attendance`, `/api/staff-attendance`, `/api/class-schedules`, `/api/class-bookings`, `/api/class-attendance` |
| Linlin | `/api/equipment`, `/api/expense-categories`, `/api/expenses`, `/api/reports` |

Current route groups and notable authorization/behavior limits:

| Prefix | Methods and suffixes | Access and notes |
|---|---|---|
| `/api/trainers` | GET/POST base; GET/PUT/DELETE `/:trainerId` | Admin writes; Admin/Receptionist/Trainer read. Trainer is restricted to the trainer profile linked to their own Staff account. |
| `/api/members` | POST `/register`; POST `/:memberId/renew`; GET `/:memberId/switch-preview`; POST `/:memberId/switch-plan`; POST `/:memberId/settle-balance` | Lifecycle routes use subscription/payment permissions; member list/detail exclude Trainer via route filter; profile/status require Admin or Receptionist. No POST/DELETE `/api/members` route is mounted. |
| `/api/subscriptions` | GET base; GET `/:subscriptionId`; PATCH `/:subscriptionId/status`; POST `/:subscriptionId/renew`; POST `/:subscriptionId/change-plan` | Admin/Receptionist/Accountant read; Admin/Receptionist write. Direct change-plan requires full payment when a balance is due. |
| `/api/payments` | GET base; POST base; POST `/settle`; POST `/:paymentId/settle`; POST `/daily-pass/checkout`; POST `/print-receipt`; POST/PATCH receipt-print routes | Payment read/create roles apply; registration, switching and settlement routes also require subscription creation permission. |
| `/api/receipts` | GET `/:identifier`; POST `/:identifier/print` | Payment read / payment create roles. |
| `/api/daily-pass-plans` | GET base and `/:dailyPassId`; POST base; PUT/PATCH `/:dailyPassId`; PATCH `/:dailyPassId/announce` | Read Admin/Receptionist/Accountant; writes Admin. Duplicate tier returns 409. |
| `/api/daily-passes` | GET base and `/:dailyPassId`; PATCH `/:dailyPassId/status`; POST `/:dailyPassId/check-in` | Reads payment/guest records; check-in uses attendance-create permission and still targets the plan table. Known schema/behavior mismatch. |
| `/api/promotions` | GET base and `/:promotionId`; POST base; PUT `/:promotionId`; PATCH `/:promotionId/announce` | Read Admin/Receptionist/Accountant (Receptionist filtered to announced, active/available); writes Admin. |
| `/api/gym-attendance` | GET base and `/:id`; POST `/check-in`; PATCH `/check-out/:memberId` | Admin/Receptionist only. |
| `/api/staff-attendance` | GET base and `/:id`; POST base; POST `/check-in`; POST `/check-out`; DELETE `/:id` | Admin only in backend constants; frontend permission config is broader (see frontend docs). |
| `/api/class-schedules` | GET base, `/trainers`, `/:id`; POST base; PUT/DELETE `/:id` | Read route filters Trainer out (current behavior: Admin/Receptionist); writes Admin. |
| `/api/class-bookings` | GET base and `/:id`; POST base; PATCH `/:id/cancel` | Read Admin/Receptionist/Trainer (Trainer own classes); create/cancel Admin/Receptionist. |
| `/api/class-attendance` | GET base and `/:id`; POST `/member`; POST `/guest`; PATCH `/:id/status` | Read Admin/Receptionist/Trainer (Trainer own classes); create/update Admin/Receptionist. |
| `/api/membership-settings` | GET base; PUT/PATCH base | GET Admin/Receptionist; update Admin. |
| `/api/plans`, `/api/membership-plans` | GET base and `/:planId`; POST base; PUT/PATCH `/:planId`; PATCH `/:planId/announce` | Read Admin/Receptionist/Accountant; writes Admin. No DELETE route mounted. |

The prior 15 December checkpoint for Linlin's 17 endpoints remains documented in [Equipment, expenses and reports API](../api/equipment-expenses-reports.md). Normal numeric wire IDs and amounts are preserved for representable values; lists use existing pagination/filter contracts. Existing routes, validators, controllers and regression tests are the implementation reference for exact payloads. No assumption is made about unmounted or unfinished endpoint names.

## API documentation and change coordination

The assignment explicitly requires API documentation. This file is the shared module index, not a complete API reference. Maintain the actual endpoint reference as a separate submission deliverable (the [API references](../api/) and any additional collection), covering method/path, auth, parameters/body, response, errors and example. Do not duplicate full schemas into every context file. Confirm with the supervisor whether a collection alone satisfies the submission requirement.

Current standalone references: [Authentication API](../api/authentication.md), [Staff Management API](../api/staff-management.md), [Trainer management API](../api/trainers.md), [Members and lifecycle API](../api/members-and-lifecycle.md), [Membership plans and settings API](../api/membership-plans-and-settings.md), [Subscriptions API](../api/subscriptions.md), [Payments and receipts API](../api/payments-and-receipts.md), [Daily passes API](../api/daily-passes.md), [Promotions API](../api/promotions.md), [Class schedules, bookings and attendance API](../api/class-bookings-attendance.md), [History & Analytics API](../api/history-analytics.md) and [Equipment, expenses and reports API](../api/equipment-expenses-reports.md). Notifications and Dashboard have no mounted backend routes; their API references remain absent until implemented/approved.

Before changing shared models, auth, pricing, payment state, date rules or an API contract, identify downstream modules and coordinate with their owners. Keep original teammate behavior unless a requirement, security or verified defect justifies a change. Review and test integrations on an isolated branch; do not overwrite teammates' work or modify unrelated features.

See [Equipment, expenses and reports API](../api/equipment-expenses-reports.md), [Authentication API](../api/authentication.md), and [Staff Management API](../api/staff-management.md).
