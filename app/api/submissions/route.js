import { publicHiringEnabled } from '../../../lib/features';
import { currentUser } from '../../../lib/session';
import { query } from '../../../lib/neon-db';
import { clientKey, rateLimit } from '../../../lib/rate-limit';

export async function POST(request) {
  if (!publicHiringEnabled) return new Response(null, { status: 404 });
  const user = await currentUser();
  if (!user) return Response.json({ error: 'Sign in first.' }, { status: 401 });
  if (!rateLimit(clientKey(request, 'submissions'), { limit: 5, windowMs: 300000 }).ok)
    return Response.json({ error: 'Try again in five minutes.' }, { status: 429 });
  const body = await request.json().catch(() => null);
  const url = URL.parse(body?.url);
  if (
    !request.headers.get('content-type')?.startsWith('application/json') ||
    !['job', 'scholarship', 'other'].includes(body?.kind) ||
    url?.protocol !== 'https:' ||
    url.username ||
    url.password ||
    url.href.length > 2048 ||
    !['title', 'employer', 'place', 'details'].every(
      (key) =>
        typeof body[key] === 'string' &&
        body[key].trim() &&
        body[key].length <= (key === 'details' ? 500 : 200),
    )
  )
    return Response.json(
      { error: 'Complete all fields with a valid HTTPS application URL.' },
      { status: 400 },
    );
  try {
    const rows = await query(
      `INSERT INTO opportunity_ingest.candidates(kind,title,source_url,snippet,search_query,employer,place)
 VALUES ($1,$2,$3,$4,$5,$6,$7) ON CONFLICT(source_url) DO NOTHING RETURNING id`,
      [
        body.kind,
        body.title.trim(),
        url.href,
        body.details,
        'Member submission: ' + user.id,
        body.employer.trim(),
        body.place.trim(),
      ],
    );
    if (!rows.length)
      return Response.json({ error: 'This link has already been submitted.' }, { status: 409 });
    return Response.json({ ok: true }, { status: 201 });
  } catch {
    return Response.json({ error: 'Submissions are temporarily unavailable.' }, { status: 503 });
  }
}
