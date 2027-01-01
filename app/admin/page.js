'use client';

import { useEffect, useState } from 'react';
import Link from 'next/link';
import { Briefcase, Tags, FileText, MessageSquare, Bookmark } from 'lucide-react';
import { formatDate } from '../../components/admin/format';

export default function AdminOverviewPage() {
  const [data, setData] = useState(null);
  const [error, setError] = useState('');

  useEffect(() => {
    fetch('/api/admin/overview')
      .then(async (r) => {
        const json = await r.json();
        if (!r.ok) throw new Error(json.error || 'Couldn’t load the dashboard.');
        return json;
      })
      .then(setData)
      .catch((err) => setError(err.message));
  }, []);

  const { stats, applications, messages } = data || {};
  const tiles = stats ? [
    ['Open jobs', stats.jobs, '/admin/jobs', Briefcase],
    ['Categories', stats.categories, '/admin/categories', Tags],
    ['Applications', stats.applications, '/admin/applications', FileText],
    ['Messages', stats.messages, '/admin/messages', MessageSquare],
    ['Saved jobs', stats.saved, null, Bookmark],
  ] : [];

  return <>
    <header className="admin-header">
      <div>
        <h1>Admin dashboard</h1>
        <p>Everything on the site at a glance.</p>
      </div>
      <Link className="button-dark" href="/admin/opportunities">Manage scholarships & opportunities</Link>
    </header>

    <nav className="career-actions" aria-label="Manage website">
      <Link className="button-secondary" href="/admin/jobs">Manage jobs</Link>
      <Link className="button-secondary" href="/admin/discovery">Review imported listings</Link>
      <Link className="button-secondary" href="/admin/settings">Edit site content</Link>
      <Link className="button-secondary" href="/admin/users">Manage accounts</Link>
    </nav>
    {error && <p className="admin-error" role="alert">{error}</p>}
    {!data && !error && <p role="status">Loading website activity…</p>}
    {data && <>
    <ul className="stat-row">
      {tiles.map(([label, value, href, Icon]) => {
        const body = <>
          <Icon size={18} aria-hidden="true"/>
          <strong>{value}</strong>
          <span>{label}</span>
        </>;
        return <li key={label}>{href ? <Link href={href} className="stat-tile">{body}</Link> : <div className="stat-tile">{body}</div>}</li>;
      })}
    </ul>

    {stats.applicationsThisWeek > 0 && <p className="admin-note">{stats.applicationsThisWeek} application{stats.applicationsThisWeek === 1 ? '' : 's'} in the last seven days.</p>}

    <section className="admin-section">
      <div className="admin-section-head">
        <h2>Latest applications</h2>
        <Link href="/admin/applications">View all</Link>
      </div>
      {applications.length
        ? <table className="admin-table">
            <thead><tr><th scope="col">Name</th><th scope="col">Role</th><th scope="col">When</th></tr></thead>
            <tbody>{applications.map((row) => <tr key={row.id}>
              <td>{row.full_name}<span className="admin-sub">{row.email}</span></td>
              <td>{row.job_title || row.job_id}</td>
              <td>{formatDate(row.created_at)}</td>
            </tr>)}</tbody>
          </table>
        : <p className="admin-empty">No applications yet.</p>}
    </section>

    <section className="admin-section">
      <div className="admin-section-head">
        <h2>Latest messages</h2>
        <Link href="/admin/messages">View all</Link>
      </div>
      {messages.length
        ? <ul className="admin-list">{messages.map((row) => <li key={row.id}>
            <div><strong>{row.full_name}</strong><span className="admin-sub">{row.email}</span></div>
            <p>{row.message}</p>
            <time>{formatDate(row.created_at)}</time>
          </li>)}</ul>
        : <p className="admin-empty">No messages yet.</p>}
    </section>
    </>}
  </>;
}
