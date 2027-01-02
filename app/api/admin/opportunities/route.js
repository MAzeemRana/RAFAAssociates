import { requireAdmin } from '../../../../lib/admin-guard';
import { query } from '../../../../lib/neon-db';

const today = "(now() AT TIME ZONE 'Asia/Karachi')::date";
const manualSource = 'Admin-managed listing';
const fields = {
  title: 240,
  employer: 240,
  place: 240,
  profession: 240,
  summary: 5000,
  eligibility: 1000,
};

function failure(error, status = 400) {
  return Response.json({ error }, { status });
}

export async function GET() {
  const { response } = await requireAdmin();
  if (response) return response;

  try {
    const rows = await query(
      `SELECT id::text, xmin::text AS version, kind, title, employer, place, profession, summary, eligibility,
      work_mode, apply_url, source_url, deadline::text AS closes, review_status,
      CASE WHEN review_status = 'approved' AND (deadline < ${today} OR rolling_until <= now()) THEN 'expired'
           WHEN review_status = 'pending' AND search_query = $1 THEN 'draft'
           WHEN review_status = 'pending' THEN 'pending'
           ELSE review_status END AS listing_status
      FROM opportunity_ingest.candidates
      ORDER BY GREATEST(published, discovered_at) DESC, id DESC`,
      [manualSource],
    );
    return Response.json({ rows }, { headers: { 'Cache-Control': 'private, no-store' } });
  } catch {
    return failure(
      'Could not load listings. Check that the opportunity inbox SQL has been applied in Neon.',
      503,
    );
  }
}

export async function POST(request) {
  const { response } = await requireAdmin();
  if (response) return response;
  if (
    request.headers.get('origin') !== new URL(request.url).origin ||
    !request.headers.get('content-type')?.startsWith('application/json')
  )
    return failure('Invalid request origin or format.', 403);

  const body = await request.json().catch(() => null);
  if (!body || !['draft', 'publish', 'unpublish'].includes(body.action))
    return failure('Invalid listing action.');
  const id = body.id ?? null;
  if (id !== null && (typeof id !== 'string' || !/^[1-9]\d{0,18}$/.test(id))) {
    return failure('Invalid listing ID.');
  }

  try {
    if (body.action === 'unpublish') {
      if (!id) return failure('Choose a listing.');
      const rows = await query(
        `UPDATE opportunity_ingest.candidates
        SET review_status = 'pending', search_query = $2
        WHERE id::text = $1 AND review_status = 'approved' RETURNING id`,
        [id, manualSource],
      );
      return rows.length
        ? Response.json({ ok: true })
        : failure('That listing is no longer published.', 409);
    }

    if (!['job', 'scholarship', 'other'].includes(body.kind))
      return failure('Choose a valid listing type.');
    const clean = {};
    for (const [key, maxLength] of Object.entries(fields)) {
      const value = body[key] ?? '';
      if (typeof value !== 'string' || value.trim().length > maxLength)
        return failure('Check the lengths of the listing fields.');
      clean[key] = value.trim();
    }
    if (![clean.title, clean.employer, clean.place, clean.profession].every(Boolean))
      return failure('Enter a title, organisation, location and field.');
    if (body.action === 'publish' && body.checked !== true)
      return failure('Confirm that you checked the official application page.');

    const url = typeof body.apply_url === 'string' ? URL.parse(body.apply_url.trim()) : null;
    if (
      url?.protocol !== 'https:' ||
      url.username ||
      url.password ||
      !url.hostname.includes('.') ||
      url.href.length > 2048
    )
      return failure('Enter a valid official HTTPS application link.');

    const deadline = body.closes || null;
    if (deadline !== null) {
      if (typeof deadline !== 'string' || !/^\d{4}-\d{2}-\d{2}$/.test(deadline))
        return failure('Enter a valid deadline or leave it blank.');
      const date = new Date(deadline);
      if (
        !Number.isFinite(+date) ||
        date.toISOString().slice(0, 10) !== deadline ||
        deadline.startsWith('0000')
      )
        return failure('Enter a valid deadline or leave it blank.');
    }

    const workMode = body.work_mode || null;
    if (workMode && !['Remote', 'Hybrid', 'On-site'].includes(workMode))
      return failure('Invalid work mode.');
    const status = body.action === 'publish' ? 'approved' : 'pending';
    const values = [
      body.kind,
      clean.title,
      clean.employer,
      clean.place,
      clean.profession,
      clean.summary,
      clean.eligibility,
      url.href,
      workMode,
      deadline,
      status,
      manualSource,
    ];
    const publishable = `($11 <> 'approved' OR $10::date IS NULL OR $10::date >= ${today})`;

    // Keep the ID and original source when editing so bookmarks and reviewed imports still resolve.
    const rows = id
      ? await query(
          `UPDATE opportunity_ingest.candidates
        SET rolling_until=NULL, kind=$1, title=$2, employer=$3, place=$4, profession=$5, summary=$6, eligibility=$7,
          apply_url=$8, work_mode=$9, deadline=$10::date, review_status=$11,
          search_query=CASE WHEN $11='pending' THEN $12 ELSE search_query END,
          published=CASE WHEN $11='approved' AND review_status<>'approved' THEN now() ELSE published END
        WHERE id::text=$13 AND xmin::text=$14 AND (review_status='approved' OR search_query=$12 OR $11='pending') AND ${publishable} RETURNING id::text`,
          [...values, id,body.version || ''],
        )
      : await query(
          `INSERT INTO opportunity_ingest.candidates
        (kind, title, employer, place, profession, summary, eligibility, apply_url, work_mode,
         deadline, review_status, search_query, source_url, published)
        SELECT $1, $2, $3, $4, $5, $6, $7, $8, $9, $10::date, $11, $12, $8,
          CASE WHEN $11='approved' THEN now() ELSE NULL END
        WHERE ${publishable} RETURNING id::text`,
          values,
        );

    return rows.length
      ? Response.json({ id: rows[0].id }, { status: id ? 200 : 201 })
      : failure('The listing was not found or the application deadline has already passed.', 422);
  } catch (error) {
    if (error?.code === '23505')
      return failure('A listing with this link already exists. Edit it instead.', 409);
    return failure('Unable to save the listing. Check the Neon setup and try again.', 503);
  }
}
