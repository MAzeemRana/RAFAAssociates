'use client';

import { useCallback, useEffect, useState } from 'react';
import Link from 'next/link';
import { Plus, Pencil, Trash2, Search } from 'lucide-react';
import JobEditor from '../../../components/admin/JobEditor';
import { formatDate } from '../../../components/admin/format';

export default function AdminJobsPage() {
  const [jobs, setJobs] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const [editing, setEditing] = useState(null);
  const [editorOpen, setEditorOpen] = useState(false);
  const [query, setQuery] = useState('');
  const [confirming, setConfirming] = useState(null);
  const [notice, setNotice] = useState('');

  const load = useCallback(() => {
    setLoading(true);
    fetch('/api/admin/jobs')
      .then(async (r) => {
        const json = await r.json();
        if (!r.ok) throw new Error(json.error || 'Couldn’t load jobs.');
        return json;
      })
      .then((json) => { setJobs(json.jobs || []); setError(''); })
      .catch((err) => setError(err.message))
      .finally(() => setLoading(false));
  }, []);

  useEffect(() => { load(); }, [load]);

  async function remove(job) {
    setConfirming(null);
    try {
      const response = await fetch(`/api/admin/jobs/${job.id}`, { method: 'DELETE' });
      const result = await response.json();
      if (!response.ok) throw new Error(result.error || 'Couldn’t delete that job.');
      setNotice(`Deleted “${job.title}”.`);
      load();
    } catch (err) {
      setError(err.message);
    }
  }

  const filtered = jobs.filter((job) => {
    if (!query) return true;
    const text = `${job.title} ${job.company} ${job.location} ${job.category}`.toLowerCase();
    return text.includes(query.toLowerCase());
  });

  return <>
    <header className="admin-header">
      <div>
        <h1>Jobs</h1>
        <p>{jobs.length} listing{jobs.length === 1 ? '' : 's'} on the site.</p>
      </div>
      <button className="button-dark" onClick={() => { setEditing(null); setEditorOpen(true); }}>
        <Plus size={16} aria-hidden="true"/> New job
      </button>
    </header>

    {notice && <p className="admin-notice" role="status">{notice}</p>}
    {error && <p className="admin-error" role="alert">{error}</p>}

    <div className="admin-toolbar">
      <label className="admin-search">
        <Search size={16} aria-hidden="true"/>
        <span className="sr-only">Search jobs</span>
        <input value={query} onChange={(e) => setQuery(e.target.value)} placeholder="Search by title, company, place"/>
      </label>
    </div>

    {loading ? <p className="admin-loading" role="status">Loading jobs…</p>
      : filtered.length
        ? <div className="admin-table-scroll">
            <table className="admin-table">
              <thead>
                <tr>
                  <th scope="col">Role</th>
                  <th scope="col">Category</th>
                  <th scope="col">Work style</th>
                  <th scope="col">Posted</th>
                  <th scope="col">Status</th>
                  <th scope="col"><span className="sr-only">Actions</span></th>
                </tr>
              </thead>
              <tbody>
                {filtered.map((job) => <tr key={job.id}>
                  <td>
                    <strong>{job.title}</strong>
                    <span className="admin-sub">{job.company} · {job.location}</span>
                  </td>
                  <td>{job.category}</td>
                  <td>{job.workplace}</td>
                  <td>{formatDate(job.posted_at)}</td>
                  <td>{job.featured ? <span className="admin-pill">Featured</span> : <span className="admin-sub">Standard</span>}</td>
                  <td className="admin-row-actions">
                    <button className="admin-icon-button" onClick={() => { setEditing(job); setEditorOpen(true); }} aria-label={`Edit ${job.title}`}><Pencil size={16}/></button>
                    {confirming === job.id
                      ? <span className="admin-confirm">
                          <button onClick={() => remove(job)}>Delete</button>
                          <button onClick={() => setConfirming(null)}>Cancel</button>
                        </span>
                      : <button className="admin-icon-button danger" onClick={() => setConfirming(job.id)} aria-label={`Delete ${job.title}`}><Trash2 size={16}/></button>}
                  </td>
                </tr>)}
              </tbody>
            </table>
          </div>
        : <p className="admin-empty">{query ? 'No jobs match that search.' : 'No jobs yet. Create the first one.'}</p>}

    <p className="admin-footnote"><Link href="/jobs">View the public job board</Link></p>

    {editorOpen && <JobEditor job={editing} onClose={() => setEditorOpen(false)} onSaved={() => { setNotice(editing ? 'Job updated.' : 'Job created.'); load(); }}/>}
  </>;
}
