# Discovery review

Go to [Admin → Discovery](https://rafaassociates.getcareer.workers.dev/admin/discovery) with an admin account.

1. **Ready to approve:** a verified title, organization, official Apply link and current application window are required. Location, category, description and eligibility appear when verified, but do not block approval. Open the source and Apply link, confirm, then select **Approve & publish**. Only this action publishes an imported preview.
2. **Needs research:** the reason explains why a listing was held. Retry if the source changed, or reject it. No need to fill anything in. For optional corrections, open **Manage listings → Edit as draft**; saving transfers it out of automation.
3. **Checking:** the Worker processes these automatically. **Check listings now** prioritizes the existing queue, and the inbox refreshes while items are waiting.
4. **Approved:** inspect or unpublish. Explicitly rolling listings expire after 14 days. For jobs confirmed open by the official Greenhouse application API with no published deadline, the review window is three days. These are not marked rolling. Listings with an unverified or unclear deadline stay out of Ready to approve.

## Deployment and checks

- Existing production database: migration already applied. For a new environment, first provision the restricted roles and run [inbox SQL](../database/opportunity-inbox.sql), then [enrichment SQL](../database/enrichment.sql) as the database owner. The active importer role is career_discovery_worker; grant it the existing claim_day, reserve_search and submit_candidates functions as well. Never grant direct write access.
- From repository root with Node 22.19+ and Chrome installed:

```sh
npm ci
npm test
npm run build
npm run test:ui
```

Use the existing website build environment. Database tests use an isolated in-memory PostgreSQL instance. UI tests use local fixtures and check mobile/desktop pages, guest access, reduced motion, overflow, layout shifts and the external Apply destination.

The site and discovery Worker deploy separately. After reviewing changes, use the existing website deployment and deploy the Worker with:

```sh
npx wrangler deploy --config discovery.toml
```

Keep the existing Cloudflare secrets. Every five minutes the Worker can check up to two batches of five, including outside the daily search time. Searches wait for the existing backlog and return at most nine new leads per run. The database caps search at 600 requests per month and extraction at 250 batch reservations per month. Failed or blocked pages still use batch capacity. Complete, verified results reach Ready to approve; the ready count depends on the sources.

Pause only extraction while leaving discovery running, then resume:

```sh
npx wrangler kv key put pauseExtraction yes --binding CLOCK --remote --config discovery.toml
npx wrangler kv key delete pauseExtraction --binding CLOCK --remote --config discovery.toml
```

Read-only monitoring in Neon:

```sql
SELECT enrichment, review_status, count(*)
FROM opportunity_ingest.candidates
WHERE search_query <> 'Admin-managed listing'
GROUP BY 1, 2;
SELECT * FROM opportunity_ingest.extract_usage ORDER BY day DESC LIMIT 7;
```
