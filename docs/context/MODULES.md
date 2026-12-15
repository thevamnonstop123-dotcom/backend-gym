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

Verified route mounts at the December 15 integration checkpoint:

| Owner / area | Mounted API prefixes |
|---|---|
| Foundation | `/api/auth`, `/api/health`, `/api/roles`, `/api/staff`, `/api/users` |
| Baka | `/api/membership-plans`, `/api/daily-pass-plans`, `/api/promotions`, `/api/history-analytics` |
| Linlin | `/api/equipment`, `/api/expense-categories`, `/api/expenses`, `/api/reports` |

Linlin's 17 endpoints at this checkpoint (all require authentication):

| Prefix | Methods and suffixes | Access |
|---|---|---|
| `/api/equipment` | GET/POST base; GET/PUT/DELETE `/:equipmentId` | Admin writes; Admin/Receptionist/Trainer read |
| `/api/expense-categories` | GET/POST base; PUT/DELETE `/:categoryId` | Admin/Accountant |
| `/api/expenses` | GET/POST base; GET/PUT/DELETE `/:expenseId`; GET `/report` | Admin/Accountant |
| `/api/reports` | GET `/financial`; GET `/payments` | Admin/Accountant |

Normal numeric wire IDs and amounts are preserved for representable values; lists use existing pagination/filter contracts. Existing routes, validators, controllers and regression tests are the implementation reference for exact payloads. No assumption is made about the unfinished modules' endpoint names.

## API documentation and change coordination

The assignment explicitly requires API documentation. This file is the shared module index, not a complete API reference. Maintain the actual endpoint reference as a separate submission deliverable (the [API references](../api/) and any additional collection), covering method/path, auth, parameters/body, response, errors and example. Do not duplicate full schemas into every context file. Confirm with the supervisor whether a collection alone satisfies the submission requirement.

Before changing shared models, auth, pricing, payment state, date rules or an API contract, identify downstream modules and coordinate with their owners. Keep original teammate behavior unless a requirement, security or verified defect justifies a change. Review and test integrations on an isolated branch; do not overwrite teammates' work or modify unrelated features.

See [Equipment, expenses and reports API](../api/equipment-expenses-reports.md), [Authentication API](../api/authentication.md), and [Staff Management API](../api/staff-management.md). Plan, daily-pass, promotion and History & Analytics endpoints still need complete standalone API references.
