-- Bind one Supabase Auth account as the store owner.
-- Run this in SQL Editor AFTER creating the user in Authentication -> Users,
-- and replace the email in step 2 with that exact address.
-- Safe to run again: it replaces the previous owner instead of adding a second one.

-- 1) Existing accounts. Copy the address from here instead of typing it.
SELECT id, email FROM auth.users ORDER BY email;

-- 2) Save the owner. Zero rows means the email did not match any account.
INSERT INTO private.order_owner (singleton, owner_id)
SELECT true, u.id
FROM auth.users AS u
WHERE u.email = 'paste-your-email-here'
ON CONFLICT (singleton) DO UPDATE SET owner_id = EXCLUDED.owner_id;

-- 3) Check: exactly one row with the intended address.
SELECT u.email AS owner_email
FROM private.order_owner AS o
JOIN auth.users AS u ON u.id = o.owner_id;
