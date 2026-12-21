# Role-Permission Matrix

This document records the minimum Role-Permission Matrix from the original assignment, Section 3.1. The four fixed system roles are `Admin`, `Receptionist`, `Trainer`, and `Accountant`. Members do not log in directly; staff perform member-related actions where the matrix permits them.

## Official matrix

| Module / resource | Admin | Receptionist | Trainer | Accountant |
| --- | --- | --- | --- | --- |
| Dashboard | F | L | L | L |
| Member Management | F | F | L | R |
| Membership Plan Management | F | R | No access | R |
| Subscription Management | F | W | No access | R |
| Payment Management | F | CR | No access | W |
| Attendance Management | F | W | L | No access |
| Staff Management | F | No access | No access | No access |
| Trainer Management | F | R | L | No access |
| Class Schedule & Booking | F | L | L | No access |
| Equipment Management | F | R | R | No access |
| Discount & Promotion | F | R | No access | R |
| Notification & Reminder | F | L | L | L |
| Expense Management | F | No access | No access | F |
| Users, Roles & System Settings | F | No access | No access | No access |
| Reports (income, expense, and other) | R | No access | No access | R |

## Access classifications

| Code | Official meaning |
| --- | --- |
| F | Full access: Create, Read, Update, Delete, or deactivate. |
| W | Create, Read, and Update; no Delete access. |
| CR | Create and Read only; payment records cannot be updated or deleted. |
| R | Read-only. |
| L | Limited access, subject to the restrictions below. |
| No access | The resource is not available to the role. The API must return `403 Forbidden`. |

## Official Limited-access restrictions

- **Dashboard:** Receptionists may see only member, subscription, and attendance summaries. Trainers may see only information related to their own classes. Accountants may see only income and expense summaries.
- **Member Management:** Trainers may see only the names and contact details of members booked into their own classes.
- **Attendance Management:** Trainers may act only for classes assigned to them, where attendance access is allowed.
- **Trainer Management:** Trainers may view only their own profile.
- **Class Schedule & Booking:** Receptionists may create or cancel bookings but may not change schedules. Trainers may view only their own classes and bookings.
- **Notification & Reminder:** Every role may see only notifications relevant to that role or user.

## Staff positions and system roles

A **staff position** is employment information, such as a position title held by a staff member. A **system role** controls access to pages and API endpoints. They are related but not interchangeable.

The assignment requires Staff Management to store staff information, including position, and assign one of the four system roles. It also requires deactivated staff to be unable to log in, and a role change to affect access immediately. Its suggested database design identifies `users -> roles` as many-to-one and a staff-to-user connection as optional one-to-one.

## Role-level and record-level authorization

Role-level authorization decides whether the role may enter a module at all; the matrix is the source of truth for that decision. Record-level authorization applies the Limited rules after the role check, for example confirming that a trainer is assigned to the requested class or that a notification belongs to the current user.

The assignment requires the server to enforce authorization for API endpoints; hiding a frontend control alone is not sufficient. Authentication failures use `401`; authenticated users without the required permission use `403`.

## Current implementation and planned enforcement

**Implemented architectural decision:** `authenticate` verifies the current user, role, staff eligibility, auth version, and session. `authorize(...)` compares the current database-backed role name with explicitly permitted fixed role names. It does not use numeric role IDs or create an implicit Admin bypass.

```javascript
router.post(
  '/',
  authenticate,
  authorize(ROLES.ADMIN),
  validateCreateUser,
  createUser
);
```

The example protects the implemented Admin-only account-creation route. It enforces role-level access only.

**Implemented Staff Management scope:** Admin-only staff creation, listing, details, employment-information updates, ordinary linked-account role changes, account assignment, and ordinary staff deactivation/reactivation are implemented. The matrix has not yet been encoded for unimplemented modules, and the Limited record-level restrictions above have not yet been implemented. No permission table is currently used; the assignment describes a `roles` table as required and a `permissions` table as optional.

**Implemented Membership Settings scope:** Admins may read and update the global membership registration fee. Receptionists may read it for member registration but cannot change it. The API enforces these role checks server-side.
