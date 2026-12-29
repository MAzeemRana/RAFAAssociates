import { NextResponse } from 'next/server';
import { auth } from '../../../../lib/auth/server';
export async function POST(request) {
  const body = await request.json().catch(() => null);
  const password = String(body?.password || '');
  const token = String(body?.token || '');
  if (password.length < 8 || password.length > 200) return NextResponse.json({ error: 'Choose a password between 8 and 200 characters.' }, { status: 400 });
  if (!token) return NextResponse.json({ error: 'Your reset link is missing or expired. Request a new one.' }, { status: 400 });
  const { error } = await auth.resetPassword({ newPassword: password, token });
  if (error) {
    console.error('Password update failed:', error);
    return NextResponse.json({ error: 'That reset link has expired. Request a new one.' }, { status: 400 });
  }
  return NextResponse.json({ ok: true });
}
