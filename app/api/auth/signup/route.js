import { NextResponse } from 'next/server';
import { AuthError, signUp } from '../../../../lib/session';
import { normalizeEmail, validEmail } from '../../../../lib/auth';
import { clientKey, rateLimit } from '../../../../lib/rate-limit';

const WINDOW = { limit: 5, windowMs: 300_000 };

export async function POST(request) {
  const limited = rateLimit(clientKey(request, 'signup'), WINDOW);
  if (!limited.ok) {
    return NextResponse.json(
      { error: 'Too many sign-up attempts. Try again in a few minutes.' },
      { status: 429, headers: { 'Retry-After': String(limited.retryAfter) } },
    );
  }

  const body = await request.json().catch(() => null);
  const fullName = String(body?.fullName || '').trim();
  const email = normalizeEmail(body?.email);
  const password = String(body?.password || '');
  if (fullName.length < 2 || fullName.length > 100) return NextResponse.json({ error: 'Enter your name (2–100 characters).' }, { status: 400 });
  if (!validEmail(email)) return NextResponse.json({ error: 'Enter a valid email address.' }, { status: 400 });
  if (password.length < 8 || password.length > 200) return NextResponse.json({ error: 'Password must contain at least 8 characters.' }, { status: 400 });
  if (!/[A-Z]/.test(password) || !/[a-z]/.test(password) || !/[0-9]/.test(password) || !/[^A-Za-z0-9]/.test(password)) {
    return NextResponse.json({ error: 'Incorrect password: meet all password requirements shown below the password field.' }, { status: 400 });
  }

  try {
    const result = await signUp({ fullName, email, password, callbackURL: new URL('/jobs', request.url).toString() });
    if (result.needsConfirmation) {
      return NextResponse.json({
        ok: true,
        needsConfirmation: true,
        notice: `Check ${email} for a link to confirm your account.`,
      }, { status: 201 });
    }
    return NextResponse.json({ ok: true, user: { fullName, email } }, { status: 201 });
  } catch (error) {
    if (error instanceof AuthError) return NextResponse.json({ error: error.message }, { status: error.status });
    console.error('Signup failed:', error);
    return NextResponse.json({ error: 'We couldn’t create your account right now.' }, { status: 500 });
  }
}
