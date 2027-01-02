'use client';
import { useEffect, useState } from 'react';
const endpoint = '/api/admin/discovery';
export default function Discovery() {
  const [rows, setRows] = useState([]),
    [config, set] = useState(null),
    [msg, note] = useState('Loading…'),
    [tab, select] = useState('ready'),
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
      await load();
      note(body.action === 'run' ? 'Checking listings now. Ready listings will appear here.' : 'Saved.');
    } catch {
      note('Request failed. Refresh and try again.');
    } finally {
      lock(false);
    }
  }
  const [limit, more] = useState(50);
  const list = rows.filter((x) => x.bucket === tab);
  const checking = rows.some((x) => x.bucket === 'queued');
  useEffect(() => {
    if (!checking || busy) return;
    const timer = setInterval(async () => {
      try {
        const response = await fetch(endpoint);
        if (!response.ok) return;
        const data = await response.json();
        setRows(data.rows || []);
        set((current) => current && {
          ...current,
          last: data.config?.last,
          extraction: data.config?.extraction,
        });
      } catch {
        // Keep the last successful preview visible; Refresh can retry immediately.
      }
    }, 30_000);
    return () => clearInterval(timer);
  }, [checking, busy]);
  return (
    <section className="discovery">
      <h1>Discovery inbox</h1>
      {msg === 'Loading…' ? null : config ? (
        <details className="sheet">
          <summary>Search schedule and activity</summary>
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
            Check listings now
          </button>
          <p>Last result: {config.last || 'No runs yet'}</p>
          <p>Last extraction: {config.extraction || 'Waiting for first batch'}</p>
        </details>
      ) : (
        <p>Scheduler not connected.</p>
      )}
      {Object.entries({
        ready: 'Ready to approve',
        needs_research: 'Needs research',
        queued: 'Checking',
        approved: 'Approved',
      }).map(([key, label]) => (
        <button
          key={key}
          aria-pressed={tab === key}
          onClick={() => {
            select(key);
            more(50);
          }}
        >
          {label} · {rows.filter((x) => x.bucket === key).length}
        </button>
      ))}
      <button disabled={busy} onClick={load}>
        Refresh
      </button>
      <p role="status">
        {msg} {list.length} listings
      </p>
      {!list.length && tab === 'ready' && msg !== 'Loading…' && (
        <p>{checking
          ? 'Listings are being checked. Verified listings will appear here automatically.'
          : 'No listings are ready to approve.'}</p>
      )}
      {list.slice(0, limit).map((x) => (
        <details className="sheet" key={x.id + ':' + x.version}>
          <summary>
            {x.search_query?.startsWith('Member submission:') ? 'Member · ' : ''}
            {x.kind} · {x.title}
          </summary>
          <p>{[x.employer, x.place, x.profession].filter(Boolean).join(' · ')}</p>
          {x.summary && <p>{x.summary}</p>}
          {!x.summary && x.snippet && x.bucket !== 'ready' && <p>{x.snippet}</p>}
          {x.eligibility && (
            <p>
              <strong>Eligibility:</strong> {x.eligibility}
            </p>
          )}
          <p>
            {x.closes ||
              (x.evidence?.open_without_deadline
                ? 'Open when checked · no deadline published'
                : x.rolling_until ? 'Rolling · recheck within 14 days' : 'Deadline not confirmed')}{' '}
            {x.work_mode}
          </p>
          {x.reason && <p>{x.reason}</p>}
          {tab === 'needs_research' && !x.reason && <p>Expired or already published destination.</p>}
          <a href={x.source_url} target="_blank" rel="noopener noreferrer">
            Inspect source ↗
          </a>
          {x.apply_url && (
            <p>
              <a href={x.apply_url} target="_blank" rel="noopener noreferrer">
                Apply ↗ {x.apply_url}
              </a>
            </p>
          )}
          {x.evidence && (
            <details>
              <summary>Source evidence</summary>
              <p>{x.evidence.deadline}</p>
              <p>{x.evidence.application}</p>
              <small>Checked {x.evidence.checked}</small>
            </details>
          )}
          <form
            onSubmit={(e) => {
              e.preventDefault();
              if (tab === 'ready')
                send({ action: 'approve', id: x.id, version: x.version, checked: true });
            }}
          >
            {tab === 'ready' && (
              <>
                <label>
                  <input type="checkbox" required /> I verified the source, application link and
                  deadline.
                </label>
                <button disabled={busy}>Approve & publish</button>
              </>
            )}
            {tab === 'needs_research' && (
              <button
                type="button"
                disabled={busy}
                onClick={() => send({ action: 'retry', id: x.id, version: x.version })}
              >
                Retry extraction
              </button>
            )}
            <button
              type="button"
              disabled={busy}
              onClick={() => send({ action: 'reject', id: x.id, version: x.version })}
            >
              {tab === 'approved' ? 'Unpublish' : 'Reject'}
            </button>
          </form>
        </details>
      ))}
      {list.length > limit && <button onClick={() => more(limit + 50)}>Show more</button>}
    </section>
  );
}
