import { NextResponse } from 'next/server';
import { auth } from '../../../../lib/auth/server';
import { normalizeEmail, validEmail } from '../../../../lib/auth';
import { clientKey, rateLimit } from '../../../../lib/rate-limit';
export async function POST(request) {
  const limited = rateLimit(clientKey(request, 'reset'), { limit: 5, windowMs: 300_000 });
  if (!limited.ok) return NextResponse.json({ error: 'Too many requests. Try again in a few minutes.' }, { status: 429 });
  const body = await request.json().catch(() => null);
  const email = normalizeEmail(body?.email);
  if (!validEmail(email)) return NextResponse.json({ error: 'Enter a valid email address.' }, { status: 400 });
  const origin = new URL(request.url).origin;
  const { error } = await auth.requestPasswordReset({ email, redirectTo: `${origin}/reset-password` });
  if (error) {
    console.error('Password reset request failed:', error);
    return NextResponse.json({ error: 'We couldn’t send that reset link right now.' }, { status: 500 });
  }
  return NextResponse.json({ ok: true, notice: 'If an account exists for that address, a reset link is on its way.' });
}
