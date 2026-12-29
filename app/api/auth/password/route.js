import { NextResponse } from 'next/server';
export async function POST() {
  return NextResponse.json({ error: 'Password reset is not connected yet in this deployment build. Please contact the site administrator.' }, { status: 501 });
}
