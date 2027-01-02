-- Run after opportunity-inbox.sql. No changes to editorial status.
BEGIN;
ALTER TABLE opportunity_ingest.candidates
 ADD COLUMN IF NOT EXISTS enrichment text NOT NULL DEFAULT 'queued',
 ADD COLUMN IF NOT EXISTS attempts integer NOT NULL DEFAULT 0,
 ADD COLUMN IF NOT EXISTS lease_until timestamptz,
 ADD COLUMN IF NOT EXISTS evidence jsonb,
 ADD COLUMN IF NOT EXISTS reason text,
 ADD COLUMN IF NOT EXISTS rolling_until timestamptz;
CREATE TABLE IF NOT EXISTS opportunity_ingest.extract_usage(day date PRIMARY KEY,batches int NOT NULL);
CREATE OR REPLACE FUNCTION opportunity_ingest.claim_extract()
RETURNS TABLE(candidate text, url text, version text)
LANGUAGE plpgsql SECURITY DEFINER SET search_path=pg_catalog AS $$
DECLARE today date := (now() AT TIME ZONE 'Asia/Karachi')::date;
BEGIN
 IF NOT pg_try_advisory_xact_lock(7314521) THEN RETURN; END IF;
 -- Reserve one credit per batch even if extraction fails. Search has its own 600/month cap.
 IF (SELECT coalesce(sum(batches),0) FROM opportunity_ingest.extract_usage
     WHERE day >= date_trunc('month',today)::date AND day <= today) >= 250 THEN RETURN; END IF;
 RETURN QUERY
 WITH pool AS (
 SELECT id,kind,discovered_at,attempts,
 CASE
 WHEN source_url ~* '^https://(jobs\.lever\.co|jobs\.ashbyhq\.com|jobs\.smartrecruiters\.com|apply\.workable\.com|[a-z.-]+\.greenhouse\.io)/[^/]+/[^/]+' THEN 4
 WHEN source_url ~* '^https://[^/]+\.(gov|edu|ac)\.[^/]+/.{12,}' AND snippet ~* 'deadline|eligib|requirements|apply by|closing date' THEN 3
 WHEN source_url ~* '^https://[^/]+(\.(gov|edu|ac)\.[^/]+|\.org)/.{12,}' THEN 2
 WHEN source_url ~* '/(jobs?|careers?|scholarships?|vacancies)/.{8,}' THEN 1
 ELSE 0 END AS preferred
 FROM opportunity_ingest.candidates
 WHERE review_status='pending' AND search_query <> 'Admin-managed listing'
 AND search_query NOT LIKE 'Member submission:%'
 AND (enrichment='queued' OR (enrichment='processing' AND lease_until<now()))
 ), ranked AS (
 SELECT id,row_number() OVER(PARTITION BY kind ORDER BY attempts DESC,preferred DESC,discovered_at DESC,id) AS priority,
 row_number() OVER(ORDER BY discovered_at,id) AS oldest FROM pool
 ), batch AS (
 SELECT c.id FROM opportunity_ingest.candidates c JOIN ranked r USING(id)
 ORDER BY (r.oldest=1) DESC,r.priority,c.id LIMIT 5 FOR UPDATE OF c SKIP LOCKED
 )
 UPDATE opportunity_ingest.candidates c SET enrichment='processing',attempts=attempts+1,lease_until=now()+interval '10 minutes'
 FROM batch WHERE c.id=batch.id RETURNING c.id::text,c.source_url,c.xmin::text;
 IF FOUND THEN
 INSERT INTO opportunity_ingest.extract_usage VALUES(today,1)
 ON CONFLICT(day) DO UPDATE SET batches=extract_usage.batches+1;
 END IF;
END $$;

CREATE OR REPLACE FUNCTION opportunity_ingest.has_extract_backlog()
RETURNS boolean LANGUAGE sql STABLE SECURITY DEFINER SET search_path=pg_catalog AS $$
 SELECT EXISTS (
   SELECT FROM opportunity_ingest.candidates
   WHERE review_status='pending' AND enrichment IN ('queued','processing')
   AND search_query <> 'Admin-managed listing' AND search_query NOT LIKE 'Member submission:%'
 )
$$;
REVOKE ALL ON FUNCTION opportunity_ingest.has_extract_backlog() FROM PUBLIC;
GRANT EXECUTE ON FUNCTION opportunity_ingest.has_extract_backlog() TO career_discovery_worker;

CREATE OR REPLACE FUNCTION opportunity_ingest.finish_extract(candidate bigint,version text,d jsonb)
RETURNS boolean LANGUAGE sql SECURITY DEFINER SET search_path=pg_catalog AS $$
 WITH checked AS (
 SELECT CASE WHEN d->>'reason' IS NOT NULL THEN d->>'reason'
 WHEN NOT EXISTS (
   SELECT FROM unnest(ARRAY['title','employer','place','profession','summary','eligibility','apply_url']) key
   WHERE nullif(trim(d->>key),'') IS NULL
 ) AND length(trim(d->>'summary'))>=45 AND length(trim(d->>'eligibility'))>=12
 AND d->>'apply_url' ~ '^https://[a-zA-Z0-9.-]+[.][a-zA-Z]+/'
 AND jsonb_typeof(d->'evidence')='object' AND d->'evidence'->>'checked' IS NOT NULL
 AND ((d->>'closes')::date >= (now() AT TIME ZONE 'Asia/Karachi')::date
 OR (d->>'closes' IS NULL AND (d->>'rolling'='true'
 OR (d->'evidence'->>'open_without_deadline'='true'
 AND d->>'apply_url' ~ '^https://(job-)?boards([.]eu)?[.]greenhouse[.]io/[^/]+/jobs/[0-9]+'))))
 THEN NULL ELSE 'Incomplete or expired evidence' END AS problem
 ), changed AS (
 UPDATE opportunity_ingest.candidates SET
 enrichment=CASE WHEN checked.problem IS NULL THEN 'ready'
 WHEN d->>'retry'='true' AND attempts<3 THEN 'processing' ELSE 'needs_research' END,
 lease_until=CASE WHEN d->>'retry'='true' AND attempts<3 THEN now()+interval '30 minutes' END,
 reason=checked.problem, evidence=d->'evidence',
 title=coalesce(d->>'title',title),employer=d->>'employer',place=d->>'place',
 profession=d->>'profession',summary=d->>'summary',eligibility=d->>'eligibility',
 apply_url=d->>'apply_url',work_mode=d->>'work_mode',deadline=(d->>'closes')::date,
 rolling_until=CASE WHEN checked.problem IS NULL AND d->'evidence'->>'open_without_deadline'='true'
 THEN now()+interval '3 days'
 WHEN d->>'rolling'='true' THEN now()+interval '14 days' END
 FROM checked WHERE id=candidate AND xmin::text=version AND review_status='pending'
 AND enrichment='processing' AND lease_until>now() AND search_query <> 'Admin-managed listing'
 AND search_query NOT LIKE 'Member submission:%'
 RETURNING id)
 SELECT EXISTS(SELECT FROM changed)
$$;
REVOKE ALL ON FUNCTION opportunity_ingest.claim_extract(),opportunity_ingest.finish_extract(bigint,text,jsonb) FROM PUBLIC;
GRANT USAGE ON SCHEMA opportunity_ingest TO career_discovery_worker;
GRANT EXECUTE ON FUNCTION opportunity_ingest.claim_extract(),opportunity_ingest.finish_extract(bigint,text,jsonb) TO career_discovery_worker;
COMMIT;
