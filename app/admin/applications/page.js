'use client';

import { useCallback, useEffect, useState } from 'react';
import { Trash2, Mail } from 'lucide-react';
import { formatDate } from '../../../components/admin/format';

export default function AdminApplicationsPage() {
  const [rows, setRows] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const [confirming, setConfirming] = useState(null);
  const [open, setOpen] = useState(null);

  const load = useCallback(() => {
    setLoading(true);
    fetch('/api/admin/applications')
      .then(async (r) => {
        const json = await r.json();
        if (!r.ok) throw new Error(json.error || 'Couldn’t load applications.');
        return json;
      })
      .then((json) => { setRows(json.applications || []); setError(''); })
      .catch((err) => setError(err.message))
      .finally(() => setLoading(false));
  }, []);

  useEffect(() => { load(); }, [load]);

  async function remove(id) {
    setConfirming(null);
    try {
      const response = await fetch(`/api/admin/applications/${id}`, { method: 'DELETE' });
      if (!response.ok) throw new Error('Couldn’t delete that application.');
      load();
    } catch (err) {
      setError(err.message);
    }
  }

  return <>
    <header className="admin-header">
      <div>
        <h1>Applications</h1>
        <p>{rows.length} application{rows.length === 1 ? '' : 's'} received.</p>
      </div>
    </header>

    {error && <p className="admin-error" role="alert">{error}</p>}

    {loading ? <p className="admin-loading" role="status">Loading applications…</p>
      : rows.length
        ? <div className="admin-table-scroll">
            <table className="admin-table">
              <thead>
                <tr>
                  <th scope="col">Applicant</th>
                  <th scope="col">Role</th>
                  <th scope="col">When</th>
                  <th scope="col"><span className="sr-only">Actions</span></th>
                </tr>
              </thead>
              <tbody>
                {rows.map((row) => <tr key={row.id}>
                  <td>
                    <strong>{row.full_name}</strong>
                    <span className="admin-sub">{row.email}</span>
                  </td>
                  <td>{row.job_title || row.job_id}<span className="admin-sub">{row.job_company || ''}</span></td>
                  <td>{formatDate(row.created_at)}</td>
                  <td className="admin-row-actions">
                    {row.cover_note && <button className="admin-text-button" onClick={() => setOpen(open === row.id ? null : row.id)} aria-expanded={open === row.id}>Note</button>}
                    <a className="admin-icon-button" href={`mailto:${row.email}`} aria-label={`Email ${row.full_name}`}><Mail size={16}/></a>
                    {confirming === row.id
                      ? <span className="admin-confirm">
                          <button onClick={() => remove(row.id)}>Delete</button>
                          <button onClick={() => setConfirming(null)}>Cancel</button>
                        </span>
                      : <button className="admin-icon-button danger" onClick={() => setConfirming(row.id)} aria-label={`Delete application from ${row.full_name}`}><Trash2 size={16}/></button>}
                  </td>
                </tr>)}
              </tbody>
            </table>
            {open && <div className="admin-drawer">
              <h2>Cover note</h2>
              <p>{rows.find((r) => r.id === open)?.cover_note}</p>
            </div>}
          </div>
        : <p className="admin-empty">No applications yet. They appear here as people apply.</p>}
  </>;
}
