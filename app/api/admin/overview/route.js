import { NextResponse } from 'next/server';
import { requireAdmin } from '../../../../lib/admin-guard';
import { adminStats, listApplications, listMessages } from '../../../../lib/data/admin';

export const dynamic = 'force-dynamic';

export async function GET() {
  const { response } = await requireAdmin();
  if (response) return response;

  try {
    const [stats, applications, messages] = await Promise.all([
      adminStats(),
      listApplications({ limit: 10 }),
      listMessages({ limit: 10 }),
    ]);
    return NextResponse.json({ stats, applications, messages });
  } catch (error) {
    console.error('Admin overview failed:', error);
    return NextResponse.json({ error: 'We couldn’t load the dashboard right now.' }, { status: 500 });
  }
}
