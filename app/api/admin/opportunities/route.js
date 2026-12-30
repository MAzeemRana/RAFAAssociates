import { NextResponse } from 'next/server';
import { requireAdmin } from '../../../../lib/admin-guard';
import { query } from '../../../../lib/neon-db';

export const dynamic = 'force-dynamic';

export async function GET() {
  const { response } = await requireAdmin();
  if (response) return response;

  try {
    const candidates = await query(
      `SELECT id, kind, title, source_url, snippet, search_query, discovered_at,
              review_status, organization, location, deadline, official_apply_url,
              description, published_opportunity_id
       FROM opportunity_ingest.candidates
       ORDER BY CASE review_status WHEN 'pending' THEN 0 WHEN 'approved' THEN 1 ELSE 2 END,
                discovered_at DESC
       LIMIT 250`,
    );
    return NextResponse.json({ candidates });
  } catch (error) {
    console.error('Opportunity inbox read failed:', error);
    return NextResponse.json(
      { error: 'The opportunity inbox is not configured yet. Run database/opportunity-inbox.sql first.' },
      { status: 503 },
    );
  }
}

export async function PATCH(request) {
  const { response } = await requireAdmin();
  if (response) return response;

  const body = await request.json().catch(() => null);
  const id = Number(body?.id);
  const action = String(body?.action || '');
  if (!Number.isSafeInteger(id) || id < 1) {
    return NextResponse.json({ error: 'A valid opportunity ID is required.' }, { status: 400 });
  }

  try {
    const [candidate] = await query(
      'SELECT * FROM opportunity_ingest.candidates WHERE id = $1 LIMIT 1',
      [id],
    );
    if (!candidate) return NextResponse.json({ error: 'Opportunity not found.' }, { status: 404 });

    if (action === 'reject' || action === 'pending') {
      if (candidate.published_opportunity_id) {
        await query(
          'UPDATE public.opportunities SET is_active = false WHERE id = $1',
          [candidate.published_opportunity_id],
        );
      }
      const reviewStatus = action === 'reject' ? 'rejected' : 'pending';
      await query(
        'UPDATE opportunity_ingest.candidates SET review_status = $2 WHERE id = $1',
        [id, reviewStatus],
      );
      return NextResponse.json({ ok: true, reviewStatus });
    }

    if (action !== 'approve_publish') {
      return NextResponse.json({ error: 'Choose Approve & Publish, Reject, or Return to pending.' }, { status: 400 });
    }

    const title = String(body?.title || '').trim().slice(0, 180);
    const organization = String(body?.organization || '').trim().slice(0, 160);
    const location = String(body?.location || '').trim().slice(0, 160) || 'Not specified';
    const description = String(body?.description || '').trim().slice(0, 10000);
    const deadline = String(body?.deadline || '').trim();
    const officialApplyUrl = String(body?.officialApplyUrl || '').trim();
    if (title.length < 3 || organization.length < 2 || description.length < 30) {
      return NextResponse.json({ error: 'Add a title, organization, and description of at least 30 characters.' }, { status: 400 });
    }
    let validApplyUrl = false;
    try {
      const parsed = new URL(officialApplyUrl);
      validApplyUrl = parsed.protocol === 'https:' && Boolean(parsed.hostname) && !parsed.username && !parsed.password;
    } catch {}
    if (!validApplyUrl || officialApplyUrl.length > 2048) {
      return NextResponse.json({ error: 'Enter the verified official application URL (HTTPS).' }, { status: 400 });
    }
    const deadlineDate = deadline ? new Date(deadline + 'T00:00:00Z') : null;
    if (deadline && (!/^\d{4}-\d{2}-\d{2}$/.test(deadline) || Number.isNaN(deadlineDate.getTime()) || deadlineDate.toISOString().slice(0, 10) !== deadline)) {
      return NextResponse.json({ error: 'Deadline must be a real date in YYYY-MM-DD format.' }, { status: 400 });
    }

    const rows = await query(
      `WITH target AS (
         SELECT id, kind, source_url, published_opportunity_id
         FROM opportunity_ingest.candidates
         WHERE id = $1
         FOR UPDATE
       ),
       inserted_or_reused AS (
         INSERT INTO public.opportunities
           (slug, kind, title, organization, location, deadline, official_apply_url, source_url, description)
         SELECT
           lower(regexp_replace($2, '[^a-zA-Z0-9]+', '-', 'g')) || '-' || target.id::text,
           target.kind, $2, $3, $4, $5, $6, target.source_url, $7
         FROM target
         WHERE target.published_opportunity_id IS NULL
         ON CONFLICT (source_url) DO UPDATE
           SET title=EXCLUDED.title, organization=EXCLUDED.organization,
               location=EXCLUDED.location, deadline=EXCLUDED.deadline,
               official_apply_url=EXCLUDED.official_apply_url,
               description=EXCLUDED.description, is_active=true
         RETURNING id
       ),
       updated_existing AS (
         UPDATE public.opportunities AS opportunity
         SET title=$2, organization=$3, location=$4, deadline=$5,
             official_apply_url=$6, description=$7, is_active=true
         FROM target
         WHERE opportunity.id = target.published_opportunity_id
         RETURNING opportunity.id
       ),
       published AS (
         SELECT id FROM inserted_or_reused
         UNION ALL
         SELECT id FROM updated_existing
         LIMIT 1
       ),
       linked AS (
         UPDATE opportunity_ingest.candidates AS candidate
         SET title=$2, organization=$3, location=$4, deadline=$5,
             official_apply_url=$6, description=$7, review_status='approved',
             published_opportunity_id=published.id
         FROM published
         WHERE candidate.id=$1
         RETURNING candidate.id, candidate.published_opportunity_id
       )
       SELECT * FROM linked`,
      [id, title, organization, location, deadline || null, officialApplyUrl, description],
    );
    if (!rows.length) {
      return NextResponse.json({ error: 'Could not publish this opportunity. Refresh the inbox and try again.' }, { status: 409 });
    }
    const publishedId = rows[0].published_opportunity_id;

    return NextResponse.json({ ok: true, publishedId, message: 'Opportunity published successfully.' });
  } catch (error) {
    console.error('Opportunity review update failed:', error);
    return NextResponse.json({ error: 'Could not update this opportunity. Check the inbox and publishing SQL setup.' }, { status: 503 });
  }
}
