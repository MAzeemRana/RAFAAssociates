import { NextResponse } from 'next/server';
import { listJobs } from '../../../lib/data/jobs';

export const dynamic = 'force-dynamic';

export async function GET(request) {
  const { searchParams } = new URL(request.url);
  try {
    const jobs = await listJobs({
      q: (searchParams.get('q') || '').trim(),
      location: (searchParams.get('location') || '').trim(),
      category: (searchParams.get('category') || '').trim(),
      workplace: (searchParams.get('workplace') || '').trim(),
      offset: searchParams.get('offset'),
      limit: searchParams.get('limit') || 100,
    });
    return NextResponse.json({ jobs, total: jobs.length, hasMore: jobs.length===200 });
  } catch (error) {
    console.error('Job search failed:', error);
    return NextResponse.json({ error: 'We couldn’t load jobs right now.' }, { status: 500 });
  }
}
