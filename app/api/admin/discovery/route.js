import { requireAdmin } from '../../../../lib/admin-guard';
import { getNeonSql } from '../../../../lib/neon-db';

async function clock(body) {
  const url = process.env.DISCOVERY_WORKER_URL;
  if (!url?.startsWith('https://') || !process.env.CONTROL_TOKEN) throw Error();
  const r = await fetch(url, {
    method: body ? 'POST' : 'GET',
    cache: 'no-store',
    redirect: 'error',
    headers: { Authorization: 'Bearer ' + process.env.CONTROL_TOKEN },
    body: JSON.stringify(body),
  });
  if (!r.ok) throw Error();
  return r.json();
}
const fail = (error, status = 400) => Response.json({ error }, { status });
export async function GET() {
  const { response } = await requireAdmin();
  if (response) return response;
  try {
    const sql = getNeonSql();
    const rows = await sql`SELECT *,id::text AS id,xmin::text AS version,deadline::text AS closes,
 CASE WHEN review_status='approved' THEN 'approved'
 WHEN enrichment='ready' AND (deadline >= (now() AT TIME ZONE 'Asia/Karachi')::date OR rolling_until>now())
 AND NOT EXISTS(SELECT FROM opportunity_ingest.candidates a WHERE a.review_status='approved' AND a.apply_url=c.apply_url)
 THEN 'ready' WHEN enrichment IN ('processing','queued') THEN 'queued' ELSE 'needs_research' END AS bucket FROM opportunity_ingest.candidates c WHERE review_status!='rejected' AND search_query <> 'Admin-managed listing' ORDER BY discovered_at DESC`;
    return Response.json({ rows, config: await clock().catch(() => null) });
  } catch {
    return fail('Check Neon inbox migration.', 503);
  }
}
export async function POST(req) {
  const { response } = await requireAdmin();
  if (response) return response;
  if (
    req.headers.get('origin') !== new URL(req.url).origin ||
    !req.headers.get('content-type')?.startsWith('application/json')
  )
    return fail('Invalid origin', 403);
  const b = await req.json().catch(() => null);
  if (!b) return fail('Invalid request');
  try {
    if (['save', 'run'].includes(b.action)) return Response.json(await clock(b));
    const sql = getNeonSql();
    if (!/^[1-9]\d*$/.test(b.id) || !/^\d+$/.test(b.version)) return fail('Refresh the preview.');
    let rows;
    if (b.action === 'reject') {
      rows = await sql`UPDATE opportunity_ingest.candidates SET review_status='rejected'
        WHERE id=${b.id} AND xmin::text=${b.version} AND search_query <> 'Admin-managed listing' RETURNING id`;
    } else if (b.action === 'retry') {
      rows =
        await sql`UPDATE opportunity_ingest.candidates SET enrichment='queued',lease_until=null,reason=null
        WHERE id=${b.id} AND xmin::text=${b.version} AND review_status='pending'
        AND enrichment IN ('ready','needs_research') AND search_query <> 'Admin-managed listing' RETURNING id`;
    } else if (b.action === 'approve' && b.checked === true) {
      rows = await sql`UPDATE opportunity_ingest.candidates SET review_status='approved',published=now()
      WHERE id=${b.id} AND xmin::text=${b.version} AND review_status='pending'
      AND enrichment='ready' AND search_query <> 'Admin-managed listing'
      AND reason IS NULL AND evidence IS NOT NULL AND apply_url ~ '^https://[a-zA-Z0-9.-]+[.][a-zA-Z]+/'
      AND least(length(trim(title)),length(trim(employer)),length(trim(place)),length(trim(profession)))>0
      AND num_nonnulls(title,employer,place,profession)=4 AND length(trim(summary))>=45 AND length(trim(eligibility))>=12
      AND (deadline >= (now() AT TIME ZONE 'Asia/Karachi')::date OR (deadline IS NULL AND rolling_until>now())) RETURNING id`;
    } else return fail('Confirm the official application page before approval.');
    return rows.length
      ? Response.json({ ok: true })
      : fail('Listing changed, expired or incomplete. Refresh and review again.', 409);
  } catch {
    return fail('Check schedule, Worker connection or duplicate application URL.', 409);
  }
}
