import { NextResponse } from 'next/server';
import { AuthError, signIn } from '../../../../lib/session';
import { normalizeEmail, validEmail } from '../../../../lib/auth';
import { clientKey, rateLimit } from '../../../../lib/rate-limit';

const WINDOW = { limit: 10, windowMs: 300_000 };

export async function POST(request) {
  const limited = rateLimit(clientKey(request, 'login'), WINDOW);
  if (!limited.ok) {
    return NextResponse.json(
      { error: 'Too many sign-in attempts. Try again in a few minutes.' },
      { status: 429, headers: { 'Retry-After': String(limited.retryAfter) } },
    );
  }

  const body = await request.json().catch(() => null);
  const email = normalizeEmail(body?.email);
  const password = String(body?.password || '');
  if (!validEmail(email)) {
    return NextResponse.json({ error: 'The email address received by the server is not valid. Please check the email field and remove any extra spaces.' }, { status: 400 });
  }
  if (password.length < 1) {
    return NextResponse.json({ error: 'Password was not received. Please enter your password again.' }, { status: 400 });
  }
  if (password.length > 200) {
    return NextResponse.json({ error: 'Password exceeds the allowed length.' }, { status: 400 });
  }

  try {
    const { user } = await signIn({ email, password });
    return NextResponse.json({ ok: true, user: { fullName: user.fullName, email: user.email, role: user.role || 'user' } });
  } catch (error) {
    if (error instanceof AuthError) return NextResponse.json({ error: error.message }, { status: error.status });
    console.error('Login failed:', error);
    return NextResponse.json({ error: 'We couldn’t sign you in right now.' }, { status: 500 });
  }
}
