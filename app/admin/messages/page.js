'use client';

import { useCallback, useEffect, useState } from 'react';
import { Trash2, Mail } from 'lucide-react';
import { formatDate } from '../../../components/admin/format';

export default function AdminMessagesPage() {
  const [rows, setRows] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const [confirming, setConfirming] = useState(null);

  const load = useCallback(() => {
    setLoading(true);
    fetch('/api/admin/messages')
      .then(async (r) => {
        const json = await r.json();
        if (!r.ok) throw new Error(json.error || 'Couldn’t load messages.');
        return json;
      })
      .then((json) => { setRows(json.messages || []); setError(''); })
      .catch((err) => setError(err.message))
      .finally(() => setLoading(false));
  }, []);

  useEffect(() => { load(); }, [load]);

  async function remove(id) {
    setConfirming(null);
    try {
      const response = await fetch(`/api/admin/messages/${id}`, { method: 'DELETE' });
      if (!response.ok) throw new Error('Couldn’t delete that message.');
      load();
    } catch (err) {
      setError(err.message);
    }
  }

  return <>
    <header className="admin-header">
      <div>
        <h1>Messages</h1>
        <p>{rows.length} message{rows.length === 1 ? '' : 's'} from the contact form.</p>
      </div>
    </header>

    {error && <p className="admin-error" role="alert">{error}</p>}

    {loading ? <p className="admin-loading" role="status">Loading messages…</p>
      : rows.length
        ? <ul className="admin-message-list">
            {rows.map((row) => <li key={row.id}>
              <div className="admin-message-head">
                <div>
                  <strong>{row.full_name}</strong>
                  <span className="admin-sub">{row.email}{row.phone ? ` · ${row.phone}` : ''}</span>
                </div>
                <div className="admin-message-meta">
                  {row.subject && <span className="admin-pill">{row.subject}</span>}
                  <time>{formatDate(row.created_at)}</time>
                </div>
              </div>
              <p className="admin-message-body">{row.message}</p>
              <div className="admin-message-actions">
                <a className="admin-text-button" href={`mailto:${row.email}`}><Mail size={15} aria-hidden="true"/> Reply by email</a>
                {confirming === row.id
                  ? <span className="admin-confirm">
                      <button onClick={() => remove(row.id)}>Delete</button>
                      <button onClick={() => setConfirming(null)}>Cancel</button>
                    </span>
                  : <button className="admin-text-button danger" onClick={() => setConfirming(row.id)}><Trash2 size={15} aria-hidden="true"/> Delete</button>}
              </div>
            </li>)}
          </ul>
        : <p className="admin-empty">No messages yet. The contact form delivers here.</p>}
  </>;
}
