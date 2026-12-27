import { NextResponse } from 'next/server';
import { requireAdmin, validateJob } from '../../../../lib/admin-guard';
import { createJob, getAdminJob, listAllJobs } from '../../../../lib/data/admin';

export const dynamic = 'force-dynamic';

export async function GET() {
  const { response } = await requireAdmin();
  if (response) return response;
  try {
    return NextResponse.json({ jobs: await listAllJobs() });
  } catch (error) {
    console.error('Admin job list failed:', error);
    return NextResponse.json({ error: 'We couldn’t load jobs right now.' }, { status: 500 });
  }
}

export async function POST(request) {
  const { response } = await requireAdmin();
  if (response) return response;

  const body = await request.json().catch(() => null);
  const { job, errors } = validateJob(body);
  if (errors.length) return NextResponse.json({ error: errors[0], errors }, { status: 400 });

  try {
    if (await getAdminJob(job.id)) {
      return NextResponse.json({ error: `A job with the id "${job.id}" already exists.` }, { status: 409 });
    }
    await createJob(job);
    return NextResponse.json({ ok: true, job }, { status: 201 });
  } catch (error) {
    console.error('Create job failed:', error);
    return NextResponse.json({ error: 'We couldn’t save that job right now.' }, { status: 500 });
  }
}
