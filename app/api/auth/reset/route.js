import { NextResponse } from 'next/server';
import { normalizeEmail, validEmail } from '../../../../lib/auth';
import { clientKey, rateLimit } from '../../../../lib/rate-limit';
export async function POST(request) {
  const limited = rateLimit(clientKey(request, 'reset'), { limit: 5, windowMs: 300_000 });
  if (!limited.ok) return NextResponse.json({ error: 'Too many requests. Try again in a few minutes.' }, { status: 429 });
  const body = await request.json().catch(() => null);
  const email = normalizeEmail(body?.email);
  if (!validEmail(email)) return NextResponse.json({ error: 'Enter a valid email address.' }, { status: 400 });
  return NextResponse.json({ error: 'Password reset is not connected yet in this deployment build. Please contact the site administrator.' }, { status: 501 });
}
