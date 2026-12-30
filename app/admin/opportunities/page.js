'use client';

import { useCallback, useEffect, useState } from 'react';
import { ExternalLink, RefreshCw } from 'lucide-react';

export default function AdminOpportunitiesPage() {
  const [candidates, setCandidates] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const [notice, setNotice] = useState('');
  const [busyId, setBusyId] = useState(null);

  const load = useCallback(async () => {
    setLoading(true);
    setError('');
    try {
      const response = await fetch('/api/admin/opportunities');
      const data = await response.json();
      if (!response.ok) throw new Error(data.error || 'Could not load discovered opportunities.');
      setCandidates(data.candidates || []);
    } catch (err) {
      setError(err.message);
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => { load(); }, [load]);

  async function review(candidate, reviewStatus) {
    setBusyId(candidate.id);
    setError('');
    setNotice('');
    try {
      const response = await fetch('/api/admin/opportunities', {
        method: 'PATCH',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ id: candidate.id, reviewStatus }),
      });
      const data = await response.json();
      if (!response.ok) throw new Error(data.error || 'Could not update this opportunity.');
      setNotice(reviewStatus === 'approved'
        ? 'Marked approved. This does not publish a job; create and verify the listing separately.'
        : reviewStatus === 'rejected' ? 'Opportunity rejected.' : 'Opportunity returned to pending review.');
      await load();
    } catch (err) {
      setError(err.message);
    } finally {
      setBusyId(null);
    }
  }

  const pending = candidates.filter((item) => item.review_status === 'pending').length;

  return <>
    <header className="admin-header">
      <div>
        <h1>Discovered opportunities</h1>
        <p>{pending} awaiting review · {candidates.length} shown</p>
      </div>
      <button className="button-secondary" onClick={load} disabled={loading}>
        <RefreshCw size={16} aria-hidden="true"/> Refresh
      </button>
    </header>

    <p className="admin-footnote">These are search leads, not verified vacancies. Check the original source, eligibility, deadline, employer and application link before creating a public listing. Approving a lead here does not publish it.</p>
    {notice && <p className="admin-notice" role="status">{notice}</p>}
    {error && <p className="admin-error" role="alert">{error}</p>}
    {loading ? <p className="admin-loading" role="status">Loading opportunities…</p>
      : candidates.length ? <div className="admin-list">
          {candidates.map((candidate) => <article className="admin-section" key={candidate.id}>
            <div className="admin-section-head">
              <h2>{candidate.title}</h2>
              <span className="admin-pill">{candidate.review_status}</span>
            </div>
            <p className="admin-sub">{candidate.kind} · Discovered {new Date(candidate.discovered_at).toLocaleString()}</p>
            {candidate.snippet && <p>{candidate.snippet}</p>}
            <p className="admin-sub">Search: {candidate.search_query}</p>
            <p><a href={candidate.source_url} target="_blank" rel="noopener noreferrer">Open original source <ExternalLink size={14} aria-hidden="true"/></a></p>
            <div className="admin-row-actions">
              <button className="button-dark" disabled={busyId === candidate.id} onClick={() => review(candidate, 'approved')}>Approve for manual listing</button>
              <button className="button-secondary" disabled={busyId === candidate.id} onClick={() => review(candidate, 'rejected')}>Reject</button>
              {candidate.review_status !== 'pending' && <button className="button-secondary" disabled={busyId === candidate.id} onClick={() => review(candidate, 'pending')}>Return to pending</button>}
            </div>
          </article>)}
        </div>
      : <p className="admin-empty">No discovered opportunities yet. Run the GitHub Actions workflow after setup.</p>}
  </>;
}
