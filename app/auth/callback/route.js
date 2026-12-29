import { NextResponse } from 'next/server';
export async function GET(request) {
  const { searchParams, origin } = new URL(request.url);
  const next = searchParams.get('next');
  const fallback = new URL('/jobs', origin);
  if (!next?.startsWith('/') || next.startsWith('//') || next.includes('\\')) {
    return NextResponse.redirect(fallback);
  }
  const target = new URL(next, origin);
  return NextResponse.redirect(target.origin === origin ? target : fallback);
}
