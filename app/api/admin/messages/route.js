import { NextResponse } from 'next/server';
import { requireAdmin } from '../../../../lib/admin-guard';
import { listMessages } from '../../../../lib/data/admin';

export const dynamic = 'force-dynamic';

export async function GET() {
  const { response } = await requireAdmin();
  if (response) return response;
  try {
    return NextResponse.json({ messages: await listMessages() });
  } catch (error) {
    console.error('Admin messages failed:', error);
    return NextResponse.json({ error: 'We couldn’t load messages right now.' }, { status: 500 });
  }
}
