import { NextResponse } from 'next/server';
import { query } from '../../../../lib/neon-db';

export const dynamic = 'force-dynamic';

export async function GET(_request, { params }) {
  const { id } = await params;
  if (!/^\d+$/.test(String(id))) {
    return NextResponse.json({ error: 'Opportunity not found.' }, { status: 404 });
  }
  try {
    const rows = await query(
      `SELECT id, slug, kind, title, organization, location, deadline,
              official_apply_url, description, published_at
       FROM public.opportunities
       WHERE id = $1 AND is_active = true
       LIMIT 1`,
      [id],
    );
    if (!rows.length) return NextResponse.json({ error: 'Opportunity not found.' }, { status: 404 });
    return NextResponse.json({ opportunity: rows[0] });
  } catch (error) {
    console.error('Public opportunity lookup failed:', error);
    return NextResponse.json({ error: 'We couldn’t load that opportunity right now.' }, { status: 500 });
  }
}
