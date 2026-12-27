import { NextResponse } from 'next/server';
import { requireAdmin } from '../../../../../lib/admin-guard';
import { deleteApplication } from '../../../../../lib/data/admin';

export async function DELETE(_request, { params }) {
  const { response } = await requireAdmin();
  if (response) return response;
  const { id } = await params;
  try {
    await deleteApplication(id);
    return NextResponse.json({ ok: true });
  } catch (error) {
    console.error('Delete application failed:', error);
    return NextResponse.json({ error: 'We couldn’t delete that application right now.' }, { status: 500 });
  }
}
