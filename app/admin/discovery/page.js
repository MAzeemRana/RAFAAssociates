'use client';
import { useEffect, useState } from 'react';
const endpoint = '/api/admin/discovery';
export default function Discovery() {
  const [rows, setRows] = useState([]),
    [config, set] = useState(null),
    [msg, note] = useState('Loading…'),
    [tab, select] = useState('pending'),
    [busy, lock] = useState(false);
  async function load() {
    try {
      const data = await (await fetch(endpoint)).json();
      setRows(data.rows || []);
      set(data.config);
      note(data.error || '');
    } catch {
      note('Could not load inbox.');
    }
  }
  useEffect(() => {
    load();
  }, []);
  async function send(body) {
    lock(true);
    try {
      const r = await fetch(endpoint, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(body),
      });
      const data = await r.json();
      if (!r.ok) return note(data.error);
      if (body.id)
        setRows((old) =>
          old.map((x) =>
            x.id === body.id
              ? { ...x, ...body, review_status: body.action === 'approve' ? 'approved' : 'rejected' }
              : x,
          ),
        );
      note(body.action === 'run' ? 'Queued. Refresh in a minute to see results.' : 'Saved.');
    } catch {
      note('Request failed. Refresh and try again.');
    } finally {
      lock(false);
    }
  }
  const [limit, more] = useState(50);
  const list = rows.filter((x) => x.review_status === tab);
  return (
    <section className="discovery">
      <h1>Discovery inbox</h1>
      {config ? (
        <div className="sheet">
          <label>
            <input
              type="checkbox"
              checked={config.enabled}
              onChange={(e) => set({ ...config, enabled: e.target.checked })}
            />{' '}
            Daily search
          </label>
          <label>
            {' '}
            Pakistan time (5 min steps){' '}
            <input
              type="time"
              step="300"
              value={config.time}
              onChange={(e) => set({ ...config, time: e.target.value })}
            />
          </label>
          {['job', 'scholarship', 'other'].map((k) => (
            <label key={k}>
              <input
                type="checkbox"
                checked={config.kinds.includes(k)}
                onChange={(e) =>
                  set({
                    ...config,
                    kinds: e.target.checked ? [...config.kinds, k] : config.kinds.filter((x) => x !== k),
                  })
                }
              />{' '}
              {k}
            </label>
          ))}
          <button
            disabled={busy || !config.kinds.length || !/:\d[05]$/.test(config.time)}
            onClick={() => send({ ...config, action: 'save' })}
          >
            Save schedule
          </button>
          <button disabled={busy} onClick={() => send({ action: 'run' })}>
            Run now
          </button>
          <p>Last result: {config.last || 'No runs yet'}</p>
        </div>
      ) : (
        <p>Scheduler not connected.</p>
      )}
      <button onClick={() => select('pending')}>Pending</button>
      <button onClick={() => select('approved')}>Approved</button>
      <button onClick={load}>Refresh</button>
      <p role="status">
        {msg} · {list.length} {tab}
      </p>
      {list.slice(0, limit).map((x) => (
        <details className="sheet" key={x.id}>
          <summary>
            {x.search_query?.startsWith('Member submission:') ? 'Member · ' : ''}
            {x.kind} · {x.title}
          </summary>
          <p>{x.snippet}</p>
          <a href={x.source_url} target="_blank" rel="noopener noreferrer">
            Inspect source ↗ {new URL(x.source_url).hostname}
          </a>
          <form
            onSubmit={(e) => {
              e.preventDefault();
              send({
                ...Object.fromEntries(new FormData(e.currentTarget)),
                id: x.id,
                action: 'approve',
              });
            }}
          >
            {Object.entries({
              title: 'Title',
              employer: 'Organization',
              place: 'Location',
              profession: 'Profession / field',
              apply_url: 'Official application URL',
              closes: 'Deadline or review-by date',
            }).map(([k, label]) => (
              <label key={k}>
                {label}
                <input
                  required
                  name={k}
                  type={k === 'closes' ? 'date' : k === 'apply_url' ? 'url' : 'text'}
                  defaultValue={x[k] || (k === 'apply_url' ? x.source_url : '')}
                />
              </label>
            ))}
            <label>
              Public description
              <textarea name="summary" maxLength={5000} defaultValue={x.summary || ''} />
            </label>
            <label>
              Eligibility
              <textarea name="eligibility" maxLength={1000} defaultValue={x.eligibility || ''} />
            </label>
            <label>
              Work mode
              <select name="work_mode" defaultValue={x.work_mode || ''}>
                <option value="">Not specified</option>
                <option>Remote</option>
                <option>Hybrid</option>
                <option>On-site</option>
              </select>
            </label>
            <label>
              <input type="checkbox" name="checked" required /> I verified the official application page
              and deadline.
            </label>
            <button disabled={busy}>Approve & publish</button>
            <button type="button" disabled={busy} onClick={() => send({ id: x.id, action: 'reject' })}>
              {tab === 'approved' ? 'Unpublish' : 'Reject'}
            </button>
          </form>
        </details>
      ))}
      {list.length > limit && <button onClick={() => more(limit + 50)}>Show more</button>}
    </section>
  );
}
