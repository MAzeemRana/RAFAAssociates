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
    const rows =
      await sql`SELECT *,deadline::text AS closes FROM opportunity_ingest.candidates WHERE review_status!='rejected' AND search_query <> 'Admin-managed listing' ORDER BY discovered_at DESC`;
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
    if (b.action === 'reject') {
      await sql`UPDATE opportunity_ingest.candidates SET review_status='rejected' WHERE id=${b.id}`;
      return Response.json({ ok: true });
    }
    if (
      b.action !== 'approve' ||
      !b.checked ||
      ![b.title, b.employer, b.place, b.profession].every(
        (x) => typeof x === 'string' && x.trim() && x.length <= 240,
      )
    )
      return fail('Complete all fields and confirm the application page.');
    const url = URL.parse(b.apply_url);
    if (
      url?.protocol !== 'https:' ||
      url.username ||
      url.password ||
      !url.hostname.includes('.') ||
      url.href.length > 2048
    )
      return fail('Use a public HTTPS application link.');
    const [schema] =
      await sql`SELECT count(*)::int AS fields FROM information_schema.columns WHERE table_schema='opportunity_ingest' AND table_name='candidates' AND column_name IN ('summary','eligibility','work_mode')`;
    if (schema.fields !== 3)
      await sql`ALTER TABLE opportunity_ingest.candidates ADD COLUMN IF NOT EXISTS summary text, ADD COLUMN IF NOT EXISTS eligibility text, ADD COLUMN IF NOT EXISTS work_mode text`;
    const rows =
      await sql`UPDATE opportunity_ingest.candidates SET review_status='approved',summary=${String(b.summary || '').slice(0, 5000)},eligibility=${String(b.eligibility || '').slice(0, 1000)},work_mode=${b.work_mode || null},title=${b.title},employer=${b.employer},place=${b.place},profession=${b.profession},apply_url=${url.href},deadline=${b.closes}::date,published=now()
      WHERE id=${b.id} AND review_status!='rejected' AND ${b.closes}::date >= (now() AT TIME ZONE 'Asia/Karachi')::date RETURNING id`;
    return rows.length ? Response.json({ ok: true }) : fail('Check deadline and review status.');
  } catch {
    return fail('Check schedule, Worker connection or duplicate application URL.', 409);
  }
}
