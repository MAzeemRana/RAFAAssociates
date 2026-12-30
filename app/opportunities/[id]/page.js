'use client';

import { useEffect, useState } from 'react';
import { useParams } from 'next/navigation';
import Link from 'next/link';
import { ArrowLeft, CalendarDays, MapPin, ExternalLink } from 'lucide-react';

export default function OpportunityDetailPage() {
  const { id } = useParams();
  const [opportunity, setOpportunity] = useState(null);
  const [loading, setLoading] = useState(true);
  const [missing, setMissing] = useState(false);
  const [error, setError] = useState('');

  useEffect(() => {
    let active = true;
    fetch(`/api/opportunities/${id}`)
      .then(async (response) => {
        const data = await response.json();
        if (response.status === 404) { if (active) setMissing(true); return null; }
        if (!response.ok) throw new Error(data.error || 'Could not load this opportunity.');
        return data.opportunity;
      })
      .then((item) => { if (active && item) setOpportunity(item); })
      .catch((err) => { if (active) setError(err.message); })
      .finally(() => { if (active) setLoading(false); });
    return () => { active = false; };
  }, [id]);

  if (loading) return <main className="page-shell detail-loading">Loading opportunity…</main>;
  if (missing) return <main className="page-shell empty-state full-empty"><h1>Opportunity not found</h1><p>This opportunity may have closed or been removed.</p><Link className="button-dark" href="/opportunities">Browse opportunities</Link></main>;
  if (error || !opportunity) return <main className="page-shell empty-state full-empty"><h1>Couldn’t load this opportunity</h1><p>{error}</p><Link className="button-dark" href="/opportunities">Back to opportunities</Link></main>;

  return <main className="page-shell detail-shell">
    <Link className="back-link" href="/opportunities"><ArrowLeft size={17} aria-hidden="true"/> Back to opportunities</Link>
    <div className="detail-layout">
      <article className="detail-main">
        <p className="eyebrow">{opportunity.kind.toUpperCase()}</p>
        <h1>{opportunity.title}</h1>
        <p className="company-name">{opportunity.organization}</p>
        <div className="detail-meta">
          <span><MapPin aria-hidden="true"/>{opportunity.location || 'Not specified'}</span>
          {opportunity.deadline && <span><CalendarDays aria-hidden="true"/>Deadline: {String(opportunity.deadline).slice(0, 10)}</span>}
        </div>
        <div className="detail-divider"/>
        <h2>About this opportunity</h2>
        <p className="detail-copy">{opportunity.description}</p>
      </article>
      <aside className="apply-panel">
        <p className="eyebrow">APPLICATION</p>
        <h3>{opportunity.deadline ? `Apply by ${String(opportunity.deadline).slice(0, 10)}` : 'Applications open'}</h3>
        <p>Review the official eligibility and application instructions before applying.</p>
        <a className="button-dark apply-cta" href={opportunity.official_apply_url} target="_blank" rel="noopener noreferrer">Apply on official website <ExternalLink size={16} aria-hidden="true"/></a>
        <div className="apply-trust">Application is handled by the official organization.</div>
      </aside>
    </div>
  </main>;
}
