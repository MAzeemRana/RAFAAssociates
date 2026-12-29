'use client';

import { useCallback, useEffect, useState } from 'react';
import { ShieldCheck, ShieldOff, Search } from 'lucide-react';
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


  const filtered = users.filter((row) => {
    if (!query) return true;
    return String(row.id).toLowerCase().includes(query.toLowerCase());
  });

  return <>
    <header className="admin-header">
      <div>
        <h1>Accounts</h1>
        <p>{users.length} account{users.length === 1 ? '' : 's'}. Admins can edit jobs, categories, and messages on this site.</p>
      </div>
    </header>

    {notice && <p className="admin-note" role="status">{notice}</p>}
    {error && <p className="admin-error" role="alert">{error}</p>}

    {managed && <div className="admin-toolbar">
      <label className="admin-search">
        <Search size={16} aria-hidden="true"/>
        <span className="sr-only">Search accounts</span>
        <input value={query} onChange={(e) => setQuery(e.target.value)} placeholder="Search by user ID"/>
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
                        <span className="admin-sub">User ID: {row.id}</span>
                      </td>
                      <td>{isAdmin ? <span className="admin-pill">Admin</span> : 'User'}</td>
                      <td>{row.created_at ? formatDate(row.created_at) : '—'}</td>
                      <td className="admin-row-actions">
                        {!isMe && (isAdmin
                          ? <button className="admin-icon-button" onClick={() => changeRole(row, 'user')} disabled={busy} aria-label={`Remove admin from user ${row.id}`} title="Remove admin"><ShieldOff size={16}/></button>
                          : <button className="admin-icon-button" onClick={() => changeRole(row, 'admin')} disabled={busy} aria-label={`Make user ${row.id} an admin`} title="Make admin"><ShieldCheck size={16}/></button>)}

                      </td>
                    </tr>;
                  })}
                </tbody>
              </table>
            </div>
          : <p className="admin-empty">{query ? 'No accounts match that search.' : 'No accounts yet.'}</p>}

    <p className="admin-footnote">Account identities are managed by Neon Auth. This page manages only application roles.</p>
  </>;
}
