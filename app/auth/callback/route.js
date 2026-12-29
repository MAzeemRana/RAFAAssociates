import { NextResponse } from 'next/server';
export async function GET(request) {
  const { searchParams, origin } = new URL(request.url);
  const next = searchParams.get('next');
  const target = next && next.startsWith('/') && !next.startsWith('//') ? next : '/jobs';
  return NextResponse.redirect(new URL(target, origin));
}
