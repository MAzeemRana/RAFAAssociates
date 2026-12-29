import { auth } from './lib/auth/server';

export default auth.middleware({
  loginUrl: '/login',
  publicRoutes: [
    '/',
    '/about',
    '/career-path',
    '/contact',
    '/jobseekers',
    '/jobs',
    '/login',
    '/signup',
    '/reset-password',
    '/auth/callback',
  ],
});

export const config = {
  matcher: ['/((?!api|_next/static|_next/image|favicon.ico|.*\\.(?:svg|png|jpg|jpeg|gif|webp|css|js|ico)$).*)'],
};
