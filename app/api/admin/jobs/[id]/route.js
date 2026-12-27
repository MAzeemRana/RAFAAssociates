import { NextResponse } from 'next/server';
import { requireAdmin, validateJob } from '../../../../../lib/admin-guard';
import { deleteJob, getAdminJob, updateJob } from '../../../../../lib/data/admin';

export const dynamic = 'force-dynamic';

export async function GET(_request, { params }) {
  const { response } = await requireAdmin();
  if (response) return response;
  const { id } = await params;
  const job = await getAdminJob(id);
  if (!job) return NextResponse.json({ error: 'Job not found' }, { status: 404 });
  return NextResponse.json({ job });
}

export async function PUT(request, { params }) {
  const { response } = await requireAdmin();
  if (response) return response;

  const { id } = await params;
  const body = await request.json().catch(() => null);
  const { job, errors } = validateJob({ ...body, id });
  if (errors.length) return NextResponse.json({ error: errors[0], errors }, { status: 400 });

  try {
    if (!(await getAdminJob(id))) return NextResponse.json({ error: 'Job not found' }, { status: 404 });
    await updateJob(id, job);
    return NextResponse.json({ ok: true, job });
  } catch (error) {
    console.error('Update job failed:', error);
    return NextResponse.json({ error: 'We couldn’t save that job right now.' }, { status: 500 });
  }
}

export async function DELETE(_request, { params }) {
  const { response } = await requireAdmin();
  if (response) return response;

  const { id } = await params;
  try {
    if (!(await getAdminJob(id))) return NextResponse.json({ error: 'Job not found' }, { status: 404 });
    await deleteJob(id);
    return NextResponse.json({ ok: true });
  } catch (error) {
    console.error('Delete job failed:', error);
    return NextResponse.json({ error: 'We couldn’t delete that job right now.' }, { status: 500 });
  }
}
