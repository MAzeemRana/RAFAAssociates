-- Run in the production database used by the site's DATABASE_URL, with
-- the same Neon Auth branch the site uses. Replace only the email below.
-- This grants access to an existing account; it does not create an identity.
WITH target AS (
  SELECT 'REPLACE_WITH_REGISTERED_EMAIL'::text AS email
),
matches AS (
  SELECT u.id::text AS user_id, u.email
  FROM neon_auth."user" AS u
  JOIN target AS t ON lower(u.email) = lower(trim(t.email))
),
granted AS (
  INSERT INTO public.user_roles (user_id, role)
  SELECT user_id, 'admin'
  FROM matches
  WHERE (SELECT count(*) FROM matches) = 1
  ON CONFLICT (user_id)
  DO UPDATE SET role = EXCLUDED.role, updated_at = now()
  RETURNING user_id, role
)
SELECT CASE
         WHEN granted.role = 'admin' THEN 'Admin access granted'
         WHEN (SELECT count(*) FROM matches) > 1 THEN 'Multiple matching accounts; no changes made'
         ELSE 'Account not found on this Neon branch; no changes made'
       END AS result,
       matches.email, granted.user_id, granted.role
FROM (VALUES (1)) AS result_row(n)
LEFT JOIN granted ON true
LEFT JOIN matches ON matches.user_id = granted.user_id;
