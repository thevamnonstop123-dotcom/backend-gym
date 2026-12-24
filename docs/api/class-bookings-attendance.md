# Classes, bookings and attendance API

This reference covers class schedules (`/api/class-schedules`), class bookings (`/api/class-bookings`), gym member attendance (`/api/gym-attendance`), class attendance (`/api/class-attendance`) and staff work attendance (`/api/staff-attendance`). These routes use varied envelopes; document consumers must inspect each response shape rather than assume one uniform contract.

## Class schedules — `/api/class-schedules`

All routes require authentication. The schedule read check filters Trainer out of `CLASS_SCHEDULE_READ`, so reads are Admin/Receptionist only; writes are Admin (`CLASS_SCHEDULE_CREATE` / `UPDATE` / `DELETE`). Responses use `{ data }`; errors use `{ message }` and controller-level status mapping. There is no validator middleware; schedule validation is performed in the service.

| Method | Path | Notes |
|---|---|---|
| `GET` | `/api/class-schedules` | Query `status` (`scheduled`, `active`, `completed`, `cancelled`; invalid → `400`), `trainerId`, `search`. Returns `200 { data }` with trainer and active staff includes. |
| `GET` | `/api/class-schedules/trainers` | Returns `200 { data }` active trainers whose Staff is active. Declared before `/:id`. |
| `GET` | `/api/class-schedules/:id` | `200 { data }` or `404` `'Class schedule not found'`. |
| `POST` | `/api/class-schedules` | Required `name` (trimmed, max 120), positive `trainerId` of an active Trainer and active Staff (`404` `'Active trainer not found'`), valid `startsAt`/`endsAt` with `endsAt > startsAt`, positive integer `capacity` (default 20), optional status enum, optional nullable `location` max 100. Returns `201 { data }`. |
| `PUT` | `/api/class-schedules/:id` | Partial validation; revalidates trainer when supplied and combined date order. Returns `200 { data }` or `404`. |
| `DELETE` | `/api/class-schedules/:id` | `200 { deleted: true }`; FK conflict `409` `'This class schedule is linked to other records and cannot be deleted.'`; missing `404`. |

Sequelize validation/database errors map to `400` `'Invalid class schedule data'`. Inconsistent/missing fields map to `400` with the specific service message.

## Class bookings — `/api/class-bookings`

All routes require authentication. Read (`BOOKING_READ`) is Admin/Receptionist/Trainer; Trainer list/detail is scoped to classes of the trainer profile linked to the authenticated Staff (`userId`). An unlinked Trainer gets an empty list and `404` on detail. Create/cancel (`BOOKING_CREATE` / `BOOKING_CANCEL`) are Admin/Receptionist. Responses use `{ success: true, data }`; create is `201`, others `200`. Errors use safe `{ error: { code, message } }`.

- `POST /api/class-bookings`: body requires positive `classId` and `memberId`.
  - Locked class must exist (`404` `CLASS_NOT_FOUND`), have status `scheduled` (`409` `CLASS_NOT_AVAILABLE`) and `startsAt > now` (`409` `CLASS_BOOKING_CLOSED`).
  - Member must be active (`404` `MEMBER_NOT_FOUND`).
  - Duplicate active `booked` booking returns `409` `BOOKING_ALREADY_EXISTS`.
  - Capacity counts `status: 'booked'`; full returns `409` `CLASS_FULL`.
  - Creates `booked` with `bookedBy` and `bookedAt`.
- `GET /api/class-bookings`: returns all bookings, or own-class bookings for Trainer, ordered by `bookedAt DESC`.
- `GET /api/class-bookings/:id`: `200 { success: true, data }`; missing/out-of-scope `404` `BOOKING_NOT_FOUND`.
- `PATCH /api/class-bookings/:id/cancel`: only `booked` bookings may cancel; otherwise `409` `BOOKING_ALREADY_CANCELLED`. Sets `cancelledAt` and `cancelledBy`.

Limitations: no cancellation cutoff policy is implemented (`BKG-05` remains an owner decision), and cancellation is not blocked by existing attendance records.

## Gym member attendance — `/api/gym-attendance`

All routes require authentication; both read and manage are Admin/Receptionist only (`GYM_ATTENDANCE_READ` / `GYM_ATTENDANCE_MANAGE`). Responses use `{ success: true, ... }`; errors use `{ error: { code, message } }`.

- `GET /api/gym-attendance`: query `page` (default 1), `limit` (default 10, max 100), `memberId`, `date` (`YYYY-MM-DD`, Asia/Yangon +06:30 boundaries), `search` (max 100, escaped LIKE on member code or full name). Returns `{ success: true, data, pagination: { total, page, limit, totalPages, hasNextPage, hasPreviousPage } }` with limited member fields (`memberId`, `memberCode`, `fullName`, `image`, `status`).
- `GET /api/gym-attendance/:id`: returns one record; invalid ID `400`, missing `404` `ATTENDANCE_NOT_FOUND`.
- `POST /api/gym-attendance/check-in`: body positive `memberId`.
  - Member must be active, else `404` `MEMBER_NOT_FOUND`.
  - Requires an active subscription covering now, or a `trialing` subscription whose `trial_ends_at` is not past, with date conditions permitting null dates; otherwise `403` `SUBSCRIPTION_INVALID`.
  - Existing open attendance (`checkOutAt = null`) returns `409` `ALREADY_CHECKED_IN`.
  - `201` `{ success: true, message: 'Member checked in successfully', data }`.
- `PATCH /api/gym-attendance/check-out/:memberId`: member missing `404`; no open attendance `409` `NOT_CHECKED_IN`; `200` `{ success: true, message: 'Member checked out successfully', data }`.

Limitations: subscription status string `'trialing'` is checked although the subscription service status allowlist does not include it; no authorized exception check-in route exists (`ATT-02` exception role/recording remains unresolved).

## Class attendance — `/api/class-attendance`

Read (`ATTENDANCE_READ`) is Admin/Receptionist/Trainer; Trainer scope is limited to own classes. Create/update are Admin/Receptionist. Responses use `{ success: true, ... }`; errors use safe `{ error: { code, message } }`.

- `GET /api/class-attendance`: query `classId`, `attendanceDate` (strict `YYYY-MM-DD`), `status` (`attended`, `missed`, `cancelled`), `page` (default 1), `limit` (default 20, max 100). Returns `{ success: true, data, pagination: { page, limit, total, totalPages, hasNextPage, hasPreviousPage } }`. Records expose `classAttendanceId`, `attendanceDate`, `classId`, `memberId`, `guestName`, `bookingId`, `checkedInAt`, `status`, plus limited `gymClass`/`member`.
- `GET /api/class-attendance/:id`: missing/out-of-scope `404` `ATTENDANCE_NOT_FOUND`.
- `POST /api/class-attendance/member`: body positive `classId`, `memberId`, optional `attendanceDate` (defaults to today's gym local date). Class must exist (`404` `CLASS_NOT_FOUND`), have status `scheduled` or `active`, and the current time must be within `[startsAt, endsAt]` (else `409` `CLASS_NOT_AVAILABLE`). Attendance date must match the class's gym local date (`400` `VALIDATION_ERROR`). Active member required (`404` `MEMBER_NOT_FOUND`); active `booked` booking required (`404` `BOOKING_NOT_FOUND`); duplicate class/member/date `409` `ATTENDANCE_ALREADY_RECORDED`. Creates `attended` with `recordedBy` and `checkedInAt`; `201`.
- `POST /api/class-attendance/guest`: body positive `classId`, trimmed `guestName` max 120, `guestPhone` matching `^\+?[0-9\s-]{7,20}$`, optional `attendanceDate`; same class availability/date rules. Duplicate guest (class/phone/date with `memberId: null`) returns `409` `ATTENDANCE_ALREADY_RECORDED`. Capacity counts booked bookings plus attended member records plus attended guest check-ins, deduplicated by booking even if a booking was later cancelled, and including guest records; over capacity returns `409` `CLASS_FULL`. Creates a `memberId: null` row; `201`.
- `PATCH /api/class-attendance/:id/status`: body `status` in `attended`, `missed`, `cancelled`. Missing `404` `ATTENDANCE_NOT_FOUND`. Cancelled attendance cannot transition to non-cancelled (`409` `ATTENDANCE_STATUS_TRANSITION_INVALID`). `200`.

Known unresolved items: guest attendance is stored only in class-attendance rows while separate `Guest` records exist for daily passes, so duplicate guest representations can occur; attendance status changes do not revisit booking capacity.

## Staff work attendance — `/api/staff-attendance`

All routes require authentication and are Admin-only (`STAFF_ATTENDANCE_READ` / `STAFF_ATTENDANCE_MANAGE`). Mounted routes: `GET /`, `GET /:id`, `POST /`, `POST /check-in`, `POST /check-out`, `DELETE /:id`. Responses use `{ success: true, data }`; create returns `201` `'Staff attendance created successfully'`. The frontend permission configuration documents Admin/Receptionist access, which does not match the backend Admin-only constants; see the frontend auth/RBAC notes.
