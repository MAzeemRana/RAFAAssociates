import { NextResponse } from 'next/server';
import { auth } from '../../../../lib/auth/server';
import { getAccountRole } from '../../../../lib/session';

export async function GET(request) {
  const url = new URL(request.url);
  const adminRequested = url.searchParams.get('destination') === 'admin';
  const failure = () => {
    const login = new URL('/login?error=google_sign_in', url);
    if (adminRequested) login.searchParams.set('destination', 'admin');
    return NextResponse.redirect(login);
  };
  if (url.searchParams.has('error') || !url.searchParams.get('neon_auth_session_verifier')) return failure();

  // Cloudflare does not need a Next.js auth proxy for OAuth. The standard
  // Neon Auth route handler redeems the verifier and sets the session cookies.
  const response = await auth.handler().GET(request, {
    params: Promise.resolve({ path: ['get-session'] }),
  });
  const session = response.ok ? await response.json().catch(() => null) : null;
  const redirect = failure();
  if (session?.user?.id) {
    const role = await getAccountRole(session.user.id);
    redirect.headers.set('Location', new URL(adminRequested || role === 'admin' ? '/admin' : '/', url).href);
  }
  redirect.headers.set('Cache-Control', 'no-store');
  for (const cookie of response.headers.getSetCookie()) redirect.headers.append('Set-Cookie', cookie);
  return redirect;
}
