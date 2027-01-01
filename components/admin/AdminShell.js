'use client';

import Link from 'next/link';
import { usePathname } from 'next/navigation';
import { LayoutDashboard, Briefcase, Tags, FileText, MessageSquare, PenLine, Users, ExternalLink, GraduationCap } from 'lucide-react';

const NAV = [
  ['Overview', '/admin', LayoutDashboard],
  ['Manage listings', '/admin/opportunities', GraduationCap],
  ['Discovery', '/admin/discovery', ExternalLink],
  ['Jobs', '/admin/jobs', Briefcase],
  ['Categories', '/admin/categories', Tags],
  ['Applications', '/admin/applications', FileText],
  ['Member inbox', '/admin/community', MessageSquare],
  ['Messages', '/admin/messages', MessageSquare],
  ['Site content', '/admin/settings', PenLine],
  ['Accounts', '/admin/users', Users],
];

export default function AdminShell({ children }) {
  const path = usePathname();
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
