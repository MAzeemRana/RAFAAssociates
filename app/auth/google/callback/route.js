import { NextResponse } from 'next/server';
import { auth } from '../../../../lib/auth/server';
import { query } from '../../../../lib/neon-db';

export async function GET(request) {
  const url = new URL(request.url);
  const failure = () => NextResponse.redirect(new URL('/login?error=google_sign_in', url));
  if (url.searchParams.has('error') || !url.searchParams.get('neon_auth_session_verifier')) return failure();

  // Redeem Neon's OAuth verifier and transfer the resulting session cookies.
  const response = await auth.handler().GET(request, {
    params: Promise.resolve({ path: ['get-session'] }),
  });
  const session = response.ok ? await response.json().catch(() => null) : null;
  const redirect = failure();

  if (session?.user?.id) {
    let role = 'user';
    try {
      const rows = await query('SELECT role FROM public.user_roles WHERE user_id = $1 LIMIT 1', [String(session.user.id)]);
      if (!rows.length) {
        await query("INSERT INTO public.user_roles (user_id, role) VALUES ($1, 'user') ON CONFLICT (user_id) DO NOTHING", [String(session.user.id)]);
      }
      role = rows[0]?.role === 'admin' ? 'admin' : 'user';
    } catch (error) {
      console.error('Could not load Google account role:', error?.message || error);
    }
    redirect.headers.set('Location', new URL(role === 'admin' ? '/admin' : '/jobs', url).href);
  }

  redirect.headers.set('Cache-Control', 'no-store');
  for (const cookie of response.headers.getSetCookie()) {
    redirect.headers.append('Set-Cookie', cookie);
  }
  return redirect;
}
