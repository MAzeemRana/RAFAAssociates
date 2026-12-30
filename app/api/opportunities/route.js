import { NextResponse } from 'next/server';
import { query } from '../../../lib/neon-db';

export const dynamic = 'force-dynamic';

export async function GET() {
  try {
    const opportunities = await query(
      `SELECT id, slug, kind, title, organization, location, deadline,
              official_apply_url, description, published_at
       FROM public.opportunities
       WHERE is_active = true
       ORDER BY deadline ASC NULLS LAST, published_at DESC
       LIMIT 100`,
    );
    return NextResponse.json({ opportunities });
  } catch (error) {
    console.error('Public opportunities list failed:', error);
    return NextResponse.json({ error: 'We couldn’t load opportunities right now.' }, { status: 500 });
  }
}
