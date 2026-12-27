import { NextResponse } from 'next/server';
import { requireAdmin } from '../../../../lib/admin-guard';
import { adminStats } from '../../../../lib/data/admin';

export const dynamic = 'force-dynamic';

export async function GET() {
  const { response } = await requireAdmin();
  if (response) return response;
  try {
    return NextResponse.json({ stats: await adminStats() });
  } catch (error) {
    console.error('Admin stats failed:', error);
    return NextResponse.json({ error: 'We couldn’t load the counts right now.' }, { status: 500 });
  }
}
