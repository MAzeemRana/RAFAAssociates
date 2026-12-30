'use client';

import { useEffect, useState } from 'react';
import Link from 'next/link';
import { ArrowUpRight, CalendarDays, MapPin, Search } from 'lucide-react';

export default function OpportunitiesPage() {
  const [opportunities, setOpportunities] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');

  useEffect(() => {
    fetch('/api/opportunities')
      .then(async (response) => {
        const data = await response.json();
        if (!response.ok) throw new Error(data.error || 'Could not load opportunities.');
        setOpportunities(data.opportunities || []);
      })
      .catch((err) => setError(err.message))
      .finally(() => setLoading(false));
  }, []);

  return <main className="page-shell">
    <section className="page-hero compact-hero">
      <p className="eyebrow"><span className="eyebrow-dot"/> CAREER &amp; LEARNING</p>
      <h1>Explore <em>opportunities.</em></h1>
      <p>Verified jobs, scholarships, fellowships and development programmes selected for applicants.</p>
    </section>
    <section className="results-column" aria-busy={loading}>
      <div className="results-head"><div><h2>Published opportunities</h2><p>{loading ? 'Loading…' : `${opportunities.length} opportunities available`}</p></div></div>
      {loading ? <p className="admin-loading">Loading opportunities…</p>
        : error ? <div className="empty-state"><Search/><h3>Couldn’t load opportunities</h3><p>{error}</p></div>
        : opportunities.length ? <div className="job-grid">
            {opportunities.map((item) => <article className="job-card" key={item.id}>
              <div className="job-card-top"><span className="flag-featured">{item.kind}</span></div>
              <p className="company-name">{item.organization}</p>
              <h3><Link href={`/opportunities/${item.id}`}>{item.title}</Link></h3>
              <div className="job-meta">
                <span><MapPin size={14} aria-hidden="true"/>{item.location || 'Not specified'}</span>
                {item.deadline && <span><CalendarDays size={14} aria-hidden="true"/>Deadline: {String(item.deadline).slice(0, 10)}</span>}
              </div>
              <div className="job-card-bottom"><strong>View details</strong><Link className="card-arrow" href={`/opportunities/${item.id}`} aria-label={`View ${item.title}`}><ArrowUpRight size={19}/></Link></div>
            </article>)}
          </div>
        : <div className="empty-state"><Search/><h3>No published opportunities yet</h3><p>New opportunities will appear here after they are verified by our team.</p></div>}
    </section>
  </main>;
}
