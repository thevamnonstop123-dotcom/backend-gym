# Database Foundation Usage

Use the shared registry, not a separate Sequelize connection:

```js
const { sequelize, Member, Subscription, MembershipPlan } = require('../models');
```

`src/config/database.js` owns the connection, model factories are in `src/models/`, associations are registered in `src/models/index.js`, and migrations are in `src/database/migrations/`.

## Models

| Area | Models → tables |
| --- | --- |
| Identity | `Role` → `roles`; `User` → `users`; `Staff` → `staff`; `AuthSession` → `auth_sessions` |
| Membership | `Member` → `members`; `Guest` → `guests`; `MembershipPlan` → `membership_plans`; `DailyPass` → `daily_passes`; `Promotion` → `promotions`; `Subscription` → `subscriptions`; `Payment` → `payments` |
| Operations | `Equipment` → `equipment`; `ExpenseCategory` → `expense_categories`; `Expense` → `expenses`; `Trainer` → `trainers`; `GymClass` → `gym_classes` |
| Attendance | `GymMemberAttendance` → `gym_member_attendances`; `StaffWorkAttendance` → `staff_work_attendance`; `ClassBooking` → `class_bookings`; `ClassAttendance` → `class_attendance`; `StaffReport` → `staff_reports` |
| Notifications | `Notification` → `notifications`; `NotificationRecipient` → `notification_recipients` |

## CRUD, filtering, and transactions

```js
const member = await Member.create({ memberCode: 'M-1001', fullName: 'Aye Aye', phone: '+959123456789' });
const found = await Member.findByPk(member.memberId);
const page = await Member.findAll({ where: { status: 'active' }, limit: 20, offset: 0 });
await found.update({ phone: '+959987654321' });
await found.reload();
await found.destroy(); // Only after foreign-key dependants are removed.

await sequelize.transaction(async (transaction) => {
  const created = await Member.create({ memberCode: 'M-1002', fullName: 'Ko Ko', phone: '+959111111111' }, { transaction });
  await Subscription.create({ memberId: created.memberId, planId: '1' }, { transaction });
});
```

Every related write in a managed transaction needs `{ transaction }`.

## Association aliases

`belongsTo` stores the foreign key, `hasOne` loads one record, and `hasMany` loads a list. Use aliases exactly.

| Source | Aliases |
| --- | --- |
| `Role` | `users` |
| `User` | `role`, `staff`, `authSessions`, `createdGymClasses`, `gymAttendancesCheckedIn`, `gymAttendancesCheckedOut`, `recordedStaffWorkAttendances`, `recordedExpenses`, `classBookingsCreated`, `classBookingsCancelled`, `submittedReports`, `reviewedReports`, `recordedClassAttendances`, `createdNotifications`, `notificationRecipients` |
| `Staff` | `user`, `trainer`, `workAttendances` |
| `AuthSession` | `user`, `replacedBySession` |
| `Member` | `subscriptions`, `gymMemberAttendances`, `payments`, `classBookings`, `classAttendances`, `notifications` |
| `Guest` | `payments`, `classAttendances` |
| `MembershipPlan`, `Promotion` | `subscriptions` |
| `DailyPass` | `payments` |
| `ExpenseCategory` | `expenses` |
| `Trainer` | `staff`, `gymClasses` |
| `Subscription` | `member`, `membershipPlan`, `promotion`, `payments`, `notifications` |
| `GymClass` | `trainer`, `createdByUser`, `classBookings`, `staffReports`, `classAttendances`, `notifications` |
| `GymMemberAttendance` | `member`, `checkedInByUser`, `checkedOutByUser` |
| `StaffWorkAttendance` | `staff`, `recordedByUser` |
| `Expense` | `expenseCategory`, `recordedByUser` |
| `Payment` | `member`, `guest`, `subscription`, `dailyPass` |
| `ClassBooking` | `gymClass`, `member`, `bookedByUser`, `cancelledByUser`, `classAttendance` |
| `StaffReport` | `submittedByUser`, `reviewedByUser`, `relatedGymClass`, `notifications` |
| `ClassAttendance` | `gymClass`, `member`, `guest`, `classBooking`, `recordedByUser` |
| `Notification` | `createdByUser`, `member`, `subscription`, `staffReport`, `relatedGymClass`, `recipients` |
| `NotificationRecipient` | `notification`, `recipientUser` |
| `Equipment` | No association |

```js
const member = await Member.findByPk(memberId, {
  include: [{ model: Subscription, as: 'subscriptions', include: [{ model: MembershipPlan, as: 'membershipPlan' }] }]
});
```

## Data and schema rules

- INT IDs are numbers. BIGINT IDs and DECIMAL money values are strings. Do not convert BIGINT IDs to `Number` or use floating-point arithmetic for money.
- Use camelCase attributes such as `memberId` and `receiptNo`, not snake_case columns.
- The nineteen new models have `timestamps: false` with explicit MySQL-managed timestamp fields. Use `reload()` after a write when generated values are needed.
- Reuse the shared models. Use a new migration for an approved schema change; never edit applied migrations or call `sequelize.sync({ force: true })` or `sequelize.sync({ alter: true })`.
- Keep business rules in services and respect foreign keys. Never run destructive integration tests against `DB_NAME`.

Future services must handle class-capacity concurrency, attendance/booking participant consistency, payment/subscription ownership, payment-type validation, atomic promotion use, notification-recipient authorization, and StaffReport status transitions.

## Tests

```bash
npm test
npm run test:db
npm run db:check
npm run db:migrate:status
```

`npm run test:db` requires an empty loopback `TEST_DB_NAME` different from `DB_NAME`. See [database setup](database-setup.md).
