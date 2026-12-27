import { NextResponse } from 'next/server';
import { requireAdmin } from '../../../../lib/admin-guard';
import { listApplications } from '../../../../lib/data/admin';

export const dynamic = 'force-dynamic';

export async function GET() {
  const { response } = await requireAdmin();
  if (response) return response;
  try {
    return NextResponse.json({ applications: await listApplications() });
  } catch (error) {
    console.error('Admin applications failed:', error);
    return NextResponse.json({ error: 'We couldn’t load applications right now.' }, { status: 500 });
  }
}
