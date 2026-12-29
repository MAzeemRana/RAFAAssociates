import { NextResponse } from 'next/server';
import { auth } from '../../../../lib/auth/server';

export async function GET(request) {
  const url = new URL(request.url);
  const failure = () => NextResponse.redirect(new URL('/login?error=google_sign_in', url));
  if (url.searchParams.has('error') || !url.searchParams.get('neon_auth_session_verifier')) return failure();

  // Cloudflare does not need a Next.js auth proxy for OAuth. The standard
  // Neon Auth route handler redeems the verifier and sets the session cookies.
  const response = await auth.handler().GET(request, {
    params: Promise.resolve({ path: ['get-session'] }),
  });
  const session = response.ok ? await response.json().catch(() => null) : null;
  const redirect = session?.user
    ? NextResponse.redirect(new URL('/jobs', url))
    : failure();
  redirect.headers.set('Cache-Control', 'no-store');
  for (const cookie of response.headers.getSetCookie()) redirect.headers.append('Set-Cookie', cookie);
  return redirect;
}
