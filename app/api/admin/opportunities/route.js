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
    if (!/^https:\/\//i.test(officialApplyUrl) || officialApplyUrl.length > 2048) {
      return NextResponse.json({ error: 'Enter the verified official application URL (HTTPS).' }, { status: 400 });
    }
    if (deadline && !/^\d{4}-\d{2}-\d{2}$/.test(deadline)) {
      return NextResponse.json({ error: 'Deadline must use YYYY-MM-DD format.' }, { status: 400 });
    }

    const values = [title, organization, location, deadline || null, officialApplyUrl, description];
    let publishedId = candidate.published_opportunity_id;

    if (publishedId) {
      await query(
        `UPDATE public.opportunities
         SET title=$2, organization=$3, location=$4, deadline=$5,
             official_apply_url=$6, description=$7, is_active=true
         WHERE id=$1`,
        [publishedId, ...values],
      );
    } else {
      const rows = await query(
        `INSERT INTO public.opportunities
           (slug, kind, title, organization, location, deadline, official_apply_url, source_url, description)
         VALUES (
           lower(regexp_replace($2, '[^a-zA-Z0-9]+', '-', 'g')) || '-' || $1::text,
           $8, $2, $3, $4, $5, $6, $9, $7
         )
         ON CONFLICT (source_url) DO NOTHING
         RETURNING id`,
        [id, title, organization, location, deadline || null, officialApplyUrl, description, candidate.kind, candidate.source_url],
      );
      if (!rows.length) {
        return NextResponse.json({ error: 'This source URL is already published. Refresh the inbox and check the existing listing.' }, { status: 409 });
      }
      publishedId = rows[0].id;
    }

    await query(
      `UPDATE opportunity_ingest.candidates
       SET title=$2, organization=$3, location=$4, deadline=$5,
           official_apply_url=$6, description=$7, review_status='approved',
           published_opportunity_id=$8
       WHERE id=$1`,
      [id, title, organization, location, deadline || null, officialApplyUrl, description, publishedId],
    );

    return NextResponse.json({ ok: true, publishedId, message: 'Opportunity published successfully.' });
  } catch (error) {
    console.error('Opportunity review update failed:', error);
    return NextResponse.json({ error: 'Could not update this opportunity. Check the inbox and publishing SQL setup.' }, { status: 503 });
  }
}
