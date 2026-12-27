'use client';

import { useEffect } from 'react';
import Link from 'next/link';
import { usePathname, useRouter } from 'next/navigation';
import { LayoutDashboard, Briefcase, FileText, MessageSquare, ExternalLink } from 'lucide-react';
import { useAuth } from '../AuthProvider';

const NAV = [
  ['Overview', '/admin', LayoutDashboard],
  ['Jobs', '/admin/jobs', Briefcase],
  ['Applications', '/admin/applications', FileText],
  ['Messages', '/admin/messages', MessageSquare],
];

export default function AdminShell({ children }) {
  const path = usePathname();
  const router = useRouter();
  const { user, ready } = useAuth();

  useEffect(() => {
    if (!ready) return;
    if (!user) router.replace('/login');
    else if (user.role !== 'admin') router.replace('/');
  }, [ready, user, router]);

  if (!ready) return <div className="admin-gate" role="status">Checking your access…</div>;

  if (!user || user.role !== 'admin') {
    return null;
  }

  return <div className="admin-shell">
    <aside className="admin-sidebar" aria-label="Admin sections">
      <p className="admin-sidebar-title">Admin</p>
      <nav className="admin-nav">
        {NAV.map(([label, href, Icon]) => {
          const active = href === '/admin' ? path === '/admin' : path.startsWith(href);
          return <Link key={href} href={href} className={active ? 'active' : ''} aria-current={active ? 'page' : undefined}>
            <Icon size={17} aria-hidden="true"/>{label}
          </Link>;
        })}
      </nav>
      <Link className="admin-exit" href="/"><ExternalLink size={15} aria-hidden="true"/> Back to site</Link>
    </aside>
    <div className="admin-main">{children}</div>
  </div>;
}
