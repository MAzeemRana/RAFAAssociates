'use client';

import { useCallback, useEffect, useState } from 'react';
import { ExternalLink, RefreshCw } from 'lucide-react';

function initialEditor(candidate) {
  return {
    title: candidate.title || '',
    organization: candidate.organization || '',
    location: candidate.location || '',
    deadline: candidate.deadline ? String(candidate.deadline).slice(0, 10) : '',
    officialApplyUrl: candidate.official_apply_url || '',
    description: candidate.description || candidate.snippet || '',
  };
}

export default function AdminOpportunitiesPage() {
  const [candidates, setCandidates] = useState([]);
  const [editors, setEditors] = useState({});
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
      const rows = data.candidates || [];
      setCandidates(rows);
      setEditors((current) => {
        const next = { ...current };
        for (const candidate of rows) {
          if (!next[candidate.id]) next[candidate.id] = initialEditor(candidate);
        }
        return next;
      });
    } catch (err) {
      setError(err.message);
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => { load(); }, [load]);

  function updateField(candidate, field, value) {
    setEditors((current) => ({
      ...current,
      [candidate.id]: { ...(current[candidate.id] || initialEditor(candidate)), [field]: value },
    }));
  }

  async function act(candidate, action) {
    setBusyId(candidate.id);
    setError('');
    setNotice('');
    try {
      const payload = action === 'approve_publish'
        ? { id: candidate.id, action, ...(editors[candidate.id] || initialEditor(candidate)) }
        : { id: candidate.id, action };
      const response = await fetch('/api/admin/opportunities', {
        method: 'PATCH',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(payload),
      });
      const data = await response.json();
      if (!response.ok) throw new Error(data.error || 'Could not update this opportunity.');
      setNotice(action === 'approve_publish'
        ? data.message || 'Opportunity published.'
        : action === 'reject' ? 'Opportunity rejected and removed from public view.' : 'Opportunity returned to pending review.');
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

    <p className="admin-footnote">Search results are unverified leads. Check the employer or institution, eligibility, deadline and official application link. Only Approve &amp; Publish makes a public listing.</p>
    {notice && <p className="admin-notice" role="status">{notice}</p>}
    {error && <p className="admin-error" role="alert">{error}</p>}
    {loading ? <p className="admin-loading" role="status">Loading opportunities…</p>
      : candidates.length ? <div className="admin-list">
          {candidates.map((candidate) => {
            const editor = editors[candidate.id] || initialEditor(candidate);
            const published = Boolean(candidate.published_opportunity_id);
            return <article className="admin-section" key={candidate.id}>
              <div className="admin-section-head">
                <h2>{candidate.title}</h2>
                <span className="admin-pill">{published ? 'published' : candidate.review_status}</span>
              </div>
              <p className="admin-sub">{candidate.kind} · Discovered {new Date(candidate.discovered_at).toLocaleString()}</p>
              {candidate.snippet && <p>{candidate.snippet}</p>}
              <p><a href={candidate.source_url} target="_blank" rel="noopener noreferrer">Open discovery source <ExternalLink size={14} aria-hidden="true"/></a></p>

              <div className="form-grid">
                <label>Public title<input value={editor.title} maxLength={180} onChange={(e) => updateField(candidate, 'title', e.target.value)}/></label>
                <label>Employer / institution<input value={editor.organization} maxLength={160} onChange={(e) => updateField(candidate, 'organization', e.target.value)} placeholder="Official organization name"/></label>
                <label>Location / eligibility<input value={editor.location} maxLength={160} onChange={(e) => updateField(candidate, 'location', e.target.value)} placeholder="Pakistan, Remote, Worldwide…"/></label>
                <label>Application deadline<input type="date" value={editor.deadline} onChange={(e) => updateField(candidate, 'deadline', e.target.value)}/></label>
                <label className="wide-label">Official application URL<input type="url" value={editor.officialApplyUrl} onChange={(e) => updateField(candidate, 'officialApplyUrl', e.target.value)} placeholder="https://official-organization-site/apply" required/></label>
                <label className="wide-label">Opportunity description<textarea rows={5} maxLength={10000} value={editor.description} onChange={(e) => updateField(candidate, 'description', e.target.value)} placeholder="Verify and write the opportunity details, eligibility and how to apply."/></label>
              </div>
              <div className="admin-row-actions">
                <button className="button-dark" disabled={busyId === candidate.id} onClick={() => act(candidate, 'approve_publish')}>
                  {busyId === candidate.id ? 'Saving…' : published ? 'Update published listing' : 'Approve & Publish'}
                </button>
                <button className="button-secondary" disabled={busyId === candidate.id} onClick={() => act(candidate, 'reject')}>Reject</button>
                {candidate.review_status !== 'pending' && <button className="button-secondary" disabled={busyId === candidate.id} onClick={() => act(candidate, 'pending')}>Return to pending</button>}
                {published && <a href={`/opportunities/${candidate.published_opportunity_id}`} target="_blank" rel="noopener noreferrer">View public listing</a>}
              </div>
            </article>;
          })}
        </div>
      : <p className="admin-empty">No discovered opportunities yet. Run the GitHub Actions workflow after setup.</p>}
  </>;
}
