import { NextResponse } from 'next/server';
import { requireAdmin } from '../../../../lib/admin-guard';
import { canManageUsers, listUsers } from '../../../../lib/data/users';

export const dynamic = 'force-dynamic';

export async function GET() {
  const { response } = await requireAdmin();
  if (response) return response;

  if (!canManageUsers()) {
    return NextResponse.json({ users: [], managed: false, notice: 'Account management needs SUPABASE_SERVICE_ROLE_KEY. Add it to the server environment to turn this on.' });
  }
  try {
    return NextResponse.json({ users: await listUsers(), managed: true });
  } catch (error) {
    console.error('List users failed:', error);
    return NextResponse.json({ users: [], managed: true, error: 'We couldn’t load accounts right now.' });
  }
}
