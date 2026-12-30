import { NextResponse } from 'next/server';
import { requireAdmin } from '../../../../lib/admin-guard';
import { query } from '../../../../lib/neon-db';

export const dynamic = 'force-dynamic';

export async function GET() {
  const { response } = await requireAdmin();
  if (response) return response;

  try {
    const candidates = await query(
      `SELECT id, kind, title, source_url, snippet, search_query, discovered_at, review_status
       FROM opportunity_ingest.candidates
       ORDER BY CASE review_status WHEN 'pending' THEN 0 ELSE 1 END, discovered_at DESC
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
  const reviewStatus = String(body?.reviewStatus || '');
  if (!Number.isSafeInteger(id) || id < 1 || !['approved', 'rejected', 'pending'].includes(reviewStatus)) {
    return NextResponse.json({ error: 'A valid opportunity ID and review status are required.' }, { status: 400 });
  }

  try {
    const rows = await query(
      `UPDATE opportunity_ingest.candidates
       SET review_status = $2
       WHERE id = $1
       RETURNING id, review_status`,
      [id, reviewStatus],
    );
    if (!rows.length) return NextResponse.json({ error: 'Opportunity not found.' }, { status: 404 });
    return NextResponse.json({ ok: true, candidate: rows[0] });
  } catch (error) {
    console.error('Opportunity review update failed:', error);
    return NextResponse.json({ error: 'Could not update this opportunity. Check the inbox SQL setup.' }, { status: 503 });
  }
}
