import { NextResponse } from 'next/server';
import { requireAdmin } from '../../../../lib/admin-guard';
import { listUsers } from '../../../../lib/data/users';
export const dynamic = 'force-dynamic';
export async function GET() {
  const { response } = await requireAdmin();
  if (response) return response;
  try { return NextResponse.json({ users: await listUsers(), managed: true }); }
  catch (error) {
    console.error('List users failed:', error);
    return NextResponse.json({ users: [], managed: false, error: 'Neon Auth user listing is unavailable for this project configuration.' });
  }
}
