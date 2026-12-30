-- Run as the trusted Neon database owner/admin.
-- First create a separate LOGIN role named career_discovery in Neon.
-- Do not grant it neon_superuser, table ownership, or direct table privileges.
BEGIN;

CREATE SCHEMA IF NOT EXISTS opportunity_ingest;
REVOKE ALL ON SCHEMA opportunity_ingest FROM PUBLIC;

CREATE TABLE IF NOT EXISTS opportunity_ingest.candidates (
  id bigint GENERATED ALWAYS AS IDENTITY PRIMARY KEY,
  kind text NOT NULL CHECK (kind IN ('job', 'scholarship', 'other')),
  title text NOT NULL CHECK (length(title) BETWEEN 1 AND 240),
  source_url text NOT NULL UNIQUE CHECK (source_url ~ '^https://'),
  snippet text NOT NULL DEFAULT '' CHECK (length(snippet) <= 500),
  search_query text NOT NULL CHECK (length(search_query) <= 300),
  discovered_at timestamptz NOT NULL DEFAULT now(),
  review_status text NOT NULL DEFAULT 'pending'
    CHECK (review_status IN ('pending', 'approved', 'rejected'))
);

CREATE TABLE IF NOT EXISTS opportunity_ingest.search_usage (
  month_start date PRIMARY KEY,
  requests integer NOT NULL CHECK (requests BETWEEN 1 AND 600)
);

CREATE OR REPLACE FUNCTION opportunity_ingest.reserve_search()
RETURNS boolean
LANGUAGE sql
SECURITY DEFINER
SET search_path = pg_catalog
AS $$
  WITH reserved AS (
    INSERT INTO opportunity_ingest.search_usage (month_start, requests)
    VALUES (date_trunc('month', now() AT TIME ZONE 'UTC')::date, 1)
    ON CONFLICT (month_start) DO UPDATE
      SET requests = opportunity_ingest.search_usage.requests + 1
      WHERE opportunity_ingest.search_usage.requests < 600
    RETURNING 1
  )
  SELECT EXISTS (SELECT 1 FROM reserved);
$$;

-- The collector can insert candidate records only. It cannot set review_status,
-- read the inbox, edit candidates, or publish jobs.
CREATE OR REPLACE FUNCTION opportunity_ingest.submit_candidates(items jsonb)
RETURNS integer
LANGUAGE sql
SECURITY DEFINER
SET search_path = pg_catalog
AS $$
  WITH inserted AS (
    INSERT INTO opportunity_ingest.candidates
      (kind, title, source_url, snippet, search_query)
    SELECT item.kind, item.title, item.source_url, item.snippet, item.search_query
    FROM pg_catalog.jsonb_to_recordset(items) AS item(
      kind text,
      title text,
      source_url text,
      snippet text,
      search_query text
    )
    WHERE item.kind IN ('job', 'scholarship', 'other')
      AND length(item.title) BETWEEN 1 AND 240
      AND length(item.source_url) <= 2048
      AND item.source_url ~ '^https://'
      AND length(item.snippet) <= 500
      AND length(item.search_query) <= 300
    LIMIT 20
    ON CONFLICT (source_url) DO NOTHING
    RETURNING 1
  )
  SELECT count(*)::integer FROM inserted;
$$;

REVOKE ALL ON FUNCTION opportunity_ingest.reserve_search() FROM PUBLIC;
REVOKE ALL ON FUNCTION opportunity_ingest.submit_candidates(jsonb) FROM PUBLIC;
GRANT USAGE ON SCHEMA opportunity_ingest TO career_discovery;
GRANT EXECUTE ON FUNCTION opportunity_ingest.reserve_search() TO career_discovery;
GRANT EXECUTE ON FUNCTION opportunity_ingest.submit_candidates(jsonb) TO career_discovery;

COMMIT;

-- The main RAFA Associates DATABASE_URL role (used by the admin panel) must
-- retain owner/admin access to this schema so administrators can review leads.
-- Do not grant that access to career_discovery.
