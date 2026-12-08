# Controlled database collation conversion

Use this manual procedure only for a local development database that already uses `utf8mb4_0900_ai_ci`. It changes no application code and does not rerun migrations. Do not use it for a shared, production, or unknown database.

The target is `utf8mb4` with `utf8mb4_general_ci`. The change can alter comparison and ordering behavior, especially for values that differ only by trailing spaces. MySQL DDL implicitly commits, so a failed conversion can leave a partially converted schema.

## 1. Back up and confirm the target

Stop local backend processes and make a logical backup with your database tool. Back up `backend/uploads/staff` with the database when Staff image references are present.

Connect to the intended development database and confirm its name before any DDL:

```sql
SELECT DATABASE() AS connected_database,
       @@character_set_database AS database_charset,
       @@collation_database AS database_collation;
```

The connected database must be the intended local development database. Do not run this procedure against the guarded integration-test database.

## 2. Check uniqueness collisions

Run these checks before conversion. Resolve every returned group before continuing.

```sql
SELECT email COLLATE utf8mb4_general_ci AS value, COUNT(*) AS copies
FROM users
GROUP BY value
HAVING COUNT(*) > 1;

SELECT contact_email COLLATE utf8mb4_general_ci AS value, COUNT(*) AS copies
FROM staff
WHERE contact_email IS NOT NULL
GROUP BY value
HAVING COUNT(*) > 1;

SELECT phone COLLATE utf8mb4_general_ci AS value, COUNT(*) AS copies
FROM staff
WHERE phone IS NOT NULL
GROUP BY value
HAVING COUNT(*) > 1;

SELECT name COLLATE utf8mb4_general_ci AS value, COUNT(*) AS copies
FROM roles
GROUP BY value
HAVING COUNT(*) > 1;
```

## 3. Convert the database and application tables

Run each statement separately. Inspect the error and current schema before attempting any recovery.

```sql
ALTER DATABASE `otm_gym_dev`
  CHARACTER SET utf8mb4
  COLLATE utf8mb4_general_ci;

ALTER TABLE roles CONVERT TO CHARACTER SET utf8mb4 COLLATE utf8mb4_general_ci;
ALTER TABLE users CONVERT TO CHARACTER SET utf8mb4 COLLATE utf8mb4_general_ci;
ALTER TABLE staff CONVERT TO CHARACTER SET utf8mb4 COLLATE utf8mb4_general_ci;

ALTER TABLE auth_sessions
  DEFAULT CHARACTER SET utf8mb4
  COLLATE utf8mb4_general_ci;
```

`auth_sessions` is handled separately because its only text columns are deliberately defined as `ascii`/`ascii_bin`. Do not run a broad `CONVERT TO CHARACTER SET` command on that table.

## 4. Verify before resuming work

Inspect the result, then run the read-only project check:

```sql
SELECT DEFAULT_CHARACTER_SET_NAME, DEFAULT_COLLATION_NAME
FROM information_schema.schemata
WHERE schema_name = DATABASE();

SELECT TABLE_NAME, TABLE_COLLATION
FROM information_schema.tables
WHERE table_schema = DATABASE()
  AND table_name IN ('roles', 'users', 'staff', 'auth_sessions')
ORDER BY TABLE_NAME;

SELECT COLUMN_NAME, CHARACTER_SET_NAME, COLLATION_NAME
FROM information_schema.columns
WHERE table_schema = DATABASE()
  AND table_name = 'auth_sessions'
  AND column_name IN ('token_hash', 'token_family')
ORDER BY COLUMN_NAME;
```

```bash
npm run db:check
```

The database and all four application tables must report `utf8mb4_general_ci`; `token_hash` and `token_family` must report `ascii` and `ascii_bin`. If a conversion fails or a uniqueness conflict appears, stop, restore the backup if needed, and use a coordinated rebuild only after preserving the required local data.
