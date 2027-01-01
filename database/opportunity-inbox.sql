-- Create a dedicated LOGIN role named career_discovery before running this file.
-- Use SQL CREATE ROLE, not a Neon console role with neon_superuser membership.
BEGIN;

CREATE SCHEMA IF NOT EXISTS opportunity_ingest;
REVOKE ALL ON SCHEMA opportunity_ingest FROM PUBLIC;

CREATE TABLE IF NOT EXISTS opportunity_ingest.candidates (
  id bigint GENERATED ALWAYS AS IDENTITY PRIMARY KEY,
  kind text NOT NULL CHECK (kind IN ('job', 'scholarship', 'other')),
  title text NOT NULL,
  source_url text NOT NULL UNIQUE,
  snippet text NOT NULL DEFAULT '',
  search_query text NOT NULL,
  discovered_at timestamptz NOT NULL DEFAULT now(),
  review_status text NOT NULL DEFAULT 'pending'
    CHECK (review_status IN ('pending', 'approved', 'rejected'))
);

CREATE TABLE IF NOT EXISTS opportunity_ingest.search_usage (
  month_start date PRIMARY KEY,
  requests integer NOT NULL CHECK (requests BETWEEN 1 AND 600)
);

-- Reserve one basic search before calling Tavily. Failed calls still consume
-- a reservation so retries cannot silently exceed the monthly cap.
CREATE OR REPLACE FUNCTION opportunity_ingest.reserve_search()
RETURNS boolean
LANGUAGE sql SECURITY DEFINER SET search_path = pg_catalog
AS $$
  WITH reserved AS (
    INSERT INTO opportunity_ingest.search_usage (month_start, requests)
    VALUES (date_trunc('month', now() AT TIME ZONE 'UTC')::date, 1)
    ON CONFLICT (month_start) DO UPDATE
    SET requests = search_usage.requests + 1
    WHERE search_usage.requests < 600
    RETURNING 1
  )
  SELECT EXISTS (SELECT 1 FROM reserved);
$$;

-- An importer may submit leads, never change review_status or publish jobs.
CREATE OR REPLACE FUNCTION opportunity_ingest.submit_candidates(items jsonb)
RETURNS integer
LANGUAGE sql SECURITY DEFINER SET search_path = pg_catalog
AS $$
  WITH inserted AS (
    INSERT INTO opportunity_ingest.candidates (kind, title, source_url, snippet, search_query)
    SELECT kind, title, source_url, snippet, search_query
    FROM jsonb_to_recordset(items) AS item(
      kind text, title text, source_url text, snippet text, search_query text
    )
    WHERE length(title) BETWEEN 1 AND 240
      AND length(source_url) <= 2048 AND source_url ~ '^https://'
      AND length(snippet) <= 500 AND length(search_query) <= 300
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
ALTER TABLE opportunity_ingest.candidates
 ADD COLUMN IF NOT EXISTS summary text,
 ADD COLUMN IF NOT EXISTS eligibility text,
 ADD COLUMN IF NOT EXISTS work_mode text,
 ADD COLUMN IF NOT EXISTS employer text,
 ADD COLUMN IF NOT EXISTS place text,
 ADD COLUMN IF NOT EXISTS profession text,
 ADD COLUMN IF NOT EXISTS apply_url text,
 ADD COLUMN IF NOT EXISTS deadline date,
 ADD COLUMN IF NOT EXISTS published timestamptz;
CREATE UNIQUE INDEX IF NOT EXISTS live_destination ON opportunity_ingest.candidates(apply_url) WHERE review_status='approved';
CREATE TABLE IF NOT EXISTS opportunity_ingest.runs(day date PRIMARY KEY);
CREATE OR REPLACE FUNCTION opportunity_ingest.claim_day() RETURNS boolean
LANGUAGE sql SECURITY DEFINER SET search_path=pg_catalog AS $$
 WITH added AS (INSERT INTO opportunity_ingest.runs VALUES ((now() AT TIME ZONE 'Asia/Karachi')::date)
 ON CONFLICT DO NOTHING RETURNING day) SELECT EXISTS(SELECT FROM added);
$$;
REVOKE ALL ON FUNCTION opportunity_ingest.claim_day() FROM PUBLIC;
GRANT EXECUTE ON FUNCTION opportunity_ingest.claim_day() TO career_discovery;
