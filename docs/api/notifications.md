# Notifications API

All endpoints require authentication. Feeds and read operations require `NOTIFICATION_READ`; announcement management is Admin-only. Recipient rows define the audience and per-user unread/read state. The API rechecks the current role and assigned Trainer for booking events.

| Method | Path | Result |
| --- | --- | --- |
| GET | `/api/notifications?page=1&limit=20&status=all` | `{data, pagination:{page,limit,total}}`; status is `all`, `read` or `unread`, limit at most 100 |
| GET | `/api/notifications/unread-count` | `{data:{count}}` |
| PATCH | `/api/notifications/:id/read` | 204; recipient-owned and idempotent |
| PATCH | `/api/notifications/read-all` | 204; recipient-owned and idempotent |
| GET | `/api/notifications/announcements` | Admin paginated history, including archived records |
| POST | `/api/notifications/announcements` | Admin; `{title,message,targetRoles:[...]}`; 201 `{data:{id}}` |
| PATCH | `/api/notifications/announcements/:id/archive` | Admin; 204, idempotent; archived announcements leave recipient feeds and counts |

Subscription reminders go to Admin and Receptionist; payment receipts also go to Accountant; bookings go to Admin, Receptionist and the assigned Trainer. Announcements target selected eligible roles. Recipients must have active accounts and any linked Staff record must be active.

Automatic notifications use unique event keys. Payment keys include the distinct payment record ID; booking keys include booking ID and creation or cancellation; reminders include subscription ID, exact expiry instant and Yangon reminder date, while expired events omit the reminder date. Writes and recipient assignment use the business transaction. The 025 migration writes a recipient-less activation marker; its persisted timestamp is the shared cutoff and must be preserved. The scheduler starts with the server and every 15 minutes thereafter, avoids process-local overlap, and drains on shutdown. Each run sends only the currently applicable Yangon-day reminder or final expiry event; it does not backfill missed days or expirations before the marker. Changing an expiry creates a new cycle.

The frontend should poll every 30 seconds within its authenticated session, clear session-scoped cache on logout, distinguish errors from empty results, and avoid inferring recipients from role alone.

The additive migration is forward-only to preserve notification history. Existing subscriptions do not record why their status became `inactive`; an inactive subscription with an elapsed end date after activation is treated as expired, so manual deactivation cannot be distinguished from automatic expiration. Payment events reflect the existing workflow's positive `paid` or `partial` receipt records; they do not establish external settlement or repair historical reconciliation.
