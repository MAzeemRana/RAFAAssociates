import { NextResponse } from 'next/server';
// Neon Managed Auth manages its own session cookies. Authorization is checked
// server-side by currentUser() and requireAdmin() in API and page loaders.
export function proxy() {
  return NextResponse.next();
}
export const config = {
  matcher: ['/((?!_next/static|_next/image|favicon.ico|.*\\.(?:svg|png|jpg|jpeg|gif|webp|css|js|ico)$).*)'],
};
