'use client';

import { Suspense } from 'react';
import { usePathname, useSearchParams } from 'next/navigation';
import SiteHeader, { Brand } from './SiteHeader';
import SaveToast from './SaveToast';

export default function PublicChrome({ footer = false }) {
  const path = usePathname();
  if (path === '/admin' || path?.startsWith('/admin/')) return null;
  if (path === '/login') {
    return <Suspense fallback={null}><LoginChrome footer={footer} /></Suspense>;
  }
  return <SiteChrome footer={footer} />;
}

function LoginChrome({ footer }) {
  const params = useSearchParams();
  return params.get('destination') === 'admin' ? null : <SiteChrome footer={footer} />;
}

function SiteChrome({ footer }) {
  if (!footer) return <SiteHeader />;
  return <>
    <footer className="site-footer"><div className="footer-inner"><div><Brand light/><p>Careers, in your DNA.<br/>Find your fit.</p></div><div className="footer-links"><div><strong>Explore</strong><a href="/jobs">Search jobs</a><a href="/career-path">Career paths</a><a href="/jobs?kind=scholarship">Scholarships</a><a href="/jobs?kind=other">Other opportunities</a><a href="/jobseekers">For jobseekers</a></div><div><strong>RAFA Associates</strong><a href="/about">About us</a><a href="/contact">Contact</a></div></div><div className="footer-bottom"><span>© 2026 RAFA Associates. All rights reserved.</span><span>Built for what’s next.</span></div></div></footer>
    <SaveToast />
  </>;
}
