'use client';

import { useCallback, useEffect, useState } from 'react';
import { ShieldCheck, ShieldOff, Trash2, Search } from 'lucide-react';
import { useAuth } from '../../../components/AuthProvider';
import { formatDate } from '../../../components/admin/format';

export default function AdminUsersPage() {
  const { user: me } = useAuth();
  const [users, setUsers] = useState([]);
  const [managed, setManaged] = useState(true);
  const [notice, setNotice] = useState('');
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const [query, setQuery] = useState('');
  const [confirming, setConfirming] = useState(null);
  const [busy, setBusy] = useState(false);

  const load = useCallback(() => {
    setLoading(true);
    fetch('/api/admin/users')
      .then(async (r) => {
        const json = await r.json();
        if (!r.ok) throw new Error(json.error || 'Couldn’t load accounts.');
        return json;
      })
      .then((json) => {
        setUsers(json.users || []);
        setManaged(json.managed !== false);
        setNotice(json.notice || '');
        setError(json.error || '');
        if (json.error) setLoading(false);
      })
      .catch((err) => setError(err.message))
      .finally(() => setLoading(false));
  }, []);

  useEffect(() => { load(); }, [load]);

  async function changeRole(target, role) {
    setBusy(true);
    setError('');
    try {
      const response = await fetch(`/api/admin/users/${target.id}`, {
        method: 'PUT',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ role }),
      });
      const result = await response.json();
      if (!response.ok) throw new Error(result.error || 'Couldn’t update that account.');
      load();
    } catch (err) {
      setError(err.message);
    } finally {
      setBusy(false);
    }
  }

  async function remove(target) {
    setConfirming(null);
    setBusy(true);
    setError('');
    try {
      const response = await fetch(`/api/admin/users/${target.id}`, { method: 'DELETE' });
      const result = await response.json();
      if (!response.ok) throw new Error(result.error || 'Couldn’t delete that account.');
      load();
    } catch (err) {
      setError(err.message);
    } finally {
      setBusy(false);
    }
  }

  const filtered = users.filter((row) => {
    if (!query) return true;
    return `${row.full_name} ${row.email}`.toLowerCase().includes(query.toLowerCase());
  });

  return <>
    <header className="admin-header">
      <div>
        <h1>Accounts</h1>
        <p>{users.length} account{users.length === 1 ? '' : 's'}. Admins can edit every job, category, and message on this site.</p>
      </div>
    </header>

    {notice && <p className="admin-note" role="status">{notice}</p>}
    {error && <p className="admin-error" role="alert">{error}</p>}

    {managed && <div className="admin-toolbar">
      <label className="admin-search">
        <Search size={16} aria-hidden="true"/>
        <span className="sr-only">Search accounts</span>
        <input value={query} onChange={(e) => setQuery(e.target.value)} placeholder="Search by name or email"/>
      </label>
    </div>}

    {loading ? <p className="admin-loading" role="status">Loading accounts…</p>
      : !managed ? null
        : filtered.length
          ? <div className="admin-table-scroll">
              <table className="admin-table">
                <thead>
                  <tr>
                    <th scope="col">Person</th>
                    <th scope="col">Role</th>
                    <th scope="col">Joined</th>
                    <th scope="col"><span className="sr-only">Actions</span></th>
                  </tr>
                </thead>
                <tbody>
                  {filtered.map((row) => {
                    const isMe = String(row.id) === String(me?.id);
                    const isAdmin = row.role === 'admin';
                    return <tr key={row.id}>
                      <td>
                        <strong>{row.full_name || 'No name'}{isMe && <span className="admin-pill">You</span>}</strong>
                        <span className="admin-sub">{row.email}</span>
                      </td>
                      <td>{isAdmin ? <span className="admin-pill">Admin</span> : 'User'}</td>
                      <td>{row.created_at ? formatDate(row.created_at) : '—'}</td>
                      <td className="admin-row-actions">
                        {!isMe && (isAdmin
                          ? <button className="admin-icon-button" onClick={() => changeRole(row, 'user')} disabled={busy} aria-label={`Remove admin from ${row.email}`} title="Remove admin"><ShieldOff size={16}/></button>
                          : <button className="admin-icon-button" onClick={() => changeRole(row, 'admin')} disabled={busy} aria-label={`Make ${row.email} an admin`} title="Make admin"><ShieldCheck size={16}/></button>)}
                        {!isMe && (confirming === row.id
                          ? <span className="admin-confirm">
                              <button onClick={() => remove(row)}>Delete</button>
                              <button onClick={() => setConfirming(null)}>Cancel</button>
                            </span>
                          : <button className="admin-icon-button danger" onClick={() => setConfirming(row.id)} disabled={busy} aria-label={`Delete ${row.email}`}><Trash2 size={16}/></button>)}
                      </td>
                    </tr>;
                  })}
                </tbody>
              </table>
            </div>
          : <p className="admin-empty">{query ? 'No accounts match that search.' : 'No accounts yet.'}</p>}

    <p className="admin-footnote">You can’t change your own role or delete your own account here, so this page can never leave the site without an admin.</p>
  </>;
}
