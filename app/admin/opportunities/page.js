'use client';

import { useEffect, useState } from 'react';
import Link from 'next/link';
import { Plus } from 'lucide-react';
import { readJSON } from '../../../components/useCareer';

const types = { scholarship: 'Scholarship', other: 'Other opportunity', job: 'Job' };
const statuses = {
  draft: 'Draft',
  pending: 'Needs review',
  approved: 'Published',
  expired: 'Expired',
  rejected: 'Rejected',
};
const fieldLabels = {
  title: 'Title',
  employer: 'Organisation',
  place: 'Location',
  profession: 'Field / category',
};

export default function ManageOpportunities() {
  const [rows, setRows] = useState(null);
  const [editor, setEditor] = useState(null);
  const [kind, setKind] = useState('');
  const [status, setStatus] = useState('');
  const [search, setSearch] = useState('');
  const [error, setError] = useState('');
  const [notice, setNotice] = useState('');
  const [busy, setBusy] = useState(false);

  async function load() {
    try {
      const data = await readJSON('/api/admin/opportunities');
      setRows(data.rows);
      return true;
    } catch (cause) {
      setError(cause.message);
      return false;
    }
  }

  useEffect(() => {
    load();
  }, []);

  async function save(payload, message) {
    setBusy(true);
    setError('');
    setNotice('');
    try {
      await readJSON('/api/admin/opportunities', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(payload),
      });
      setEditor(null);
      setNotice(message);
      await load();
    } catch (cause) {
      setError(cause.message);
    } finally {
      setBusy(false);
    }
  }

  function openEditor(row) {
    setError('');
    setNotice('');
    setEditor(row);
  }

  function submit(event) {
    event.preventDefault();
    const action = event.nativeEvent.submitter?.value || 'draft';
    const data = Object.fromEntries(new FormData(event.currentTarget));
    save(
      { ...data, id: editor.id, version: editor.version, action, checked: data.checked === 'on' },
      action === 'publish' ? 'Listing published.' : 'Draft saved. It is not publicly visible.',
    );
  }

  const visibleRows = (rows || []).filter(
    (row) =>
      (!kind || kind === row.kind) &&
      (!status || status === row.listing_status) &&
      [row.title, row.employer, row.place, row.profession]
        .join(' ')
        .toLowerCase()
        .includes(search.trim().toLowerCase()),
  );

  return (
    <section className="career admin-opportunities">
      <header className="admin-header">
        <div>
          <h1>Manage listings</h1>
          <p>Publish scholarships, external jobs and other opportunities.</p>
        </div>
        <button
          type="button"
          className="career-primary"
          disabled={busy || !!editor}
          onClick={() => openEditor({ kind: kind || 'scholarship' })}
        >
          <Plus size={17} /> Add listing
        </button>
      </header>

      {error && (
        <p className="admin-error" role="alert">
          {error}
        </p>
      )}
      {notice && (
        <p className="career-status" role="status">
          {notice}
        </p>
      )}

      {editor ? (
        <form className="member-panel" key={editor.id || 'new'} onSubmit={submit}>
          <h2>{editor.id ? 'Edit listing' : 'New listing'}</h2>
          <fieldset disabled={busy}>
            <div className="listing-admin-fields">
              <label>
                Type
                <select name="kind" defaultValue={editor.kind}>
                  {Object.entries(types).map(([value, label]) => (
                    <option key={value} value={value}>
                      {label}
                    </option>
                  ))}
                </select>
              </label>
              <label>
                Deadline (Pakistan time)
                <input name="closes" type="date" defaultValue={editor.closes || ''} />
                <small>Leave blank if there is no fixed deadline.</small>
              </label>
              {Object.entries(fieldLabels).map(([name, label]) => (
                <label key={name}>
                  {label}
                  <input name={name} required maxLength={240} defaultValue={editor[name] || ''} />
                </label>
              ))}
              <label>
                Work mode
                <select name="work_mode" defaultValue={editor.work_mode || ''}>
                  <option value="">Not specified</option>
                  {['Remote', 'Hybrid', 'On-site'].map((mode) => (
                    <option key={mode}>{mode}</option>
                  ))}
                </select>
              </label>
              <label>
                Official application URL
                <input
                  name="apply_url"
                  type="url"
                  required
                  maxLength={2048}
                  placeholder="https://"
                  defaultValue={editor.apply_url || editor.source_url || ''}
                />
              </label>
            </div>
            <label>
              Description
              <textarea name="summary" maxLength={5000} defaultValue={editor.summary || ''} />
            </label>
            <label>
              Eligibility
              <textarea name="eligibility" maxLength={1000} defaultValue={editor.eligibility || ''} />
            </label>
            <label className="listing-admin-confirm">
              <input name="checked" type="checkbox" /> I checked the official application page.
            </label>
            <div className="career-actions">
              <button value="draft">
                {editor.listing_status === 'approved' ? 'Move to draft' : 'Save draft'}
              </button>
              {editor.listing_status!=='pending' && <button className="career-primary" value="publish">
                {editor.listing_status === 'approved' ? 'Update live listing' : 'Publish listing'}
              </button>}
              <button type="button" onClick={() => setEditor(null)}>
                Cancel
              </button>
            </div>
          </fieldset>
        </form>
      ) : (
        <>
          <nav className="career-filters" aria-label="Listing filters">
            <input
              type="search"
              aria-label="Search listings"
              placeholder="Search listings"
              value={search}
              onChange={(e) => setSearch(e.target.value)}
            />
            <select aria-label="Listing type" value={kind} onChange={(e) => setKind(e.target.value)}>
              <option value="">All types</option>
              {Object.entries(types).map(([value, label]) => (
                <option key={value} value={value}>
                  {label}
                </option>
              ))}
            </select>
            <select
              aria-label="Listing status"
              value={status}
              onChange={(e) => setStatus(e.target.value)}
            >
              <option value="">All statuses</option>
              {Object.entries(statuses).map(([value, label]) => (
                <option key={value} value={value}>
                  {label}
                </option>
              ))}
            </select>
            {error && <button onClick={load}>Retry</button>}
          </nav>
          {!rows && !error && <p role="status">Loading listings…</p>}
          {rows && !visibleRows.length && <p className="admin-empty">No matching listings.</p>}
          <ul className="listing-admin-list">
            {visibleRows.map((row) => (
              <li key={row.id}>
                <div>
                  <span className="listing-admin-status">
                    {statuses[row.listing_status]} · {types[row.kind]}
                  </span>
                  <h3>{row.title}</h3>
                  <small>
                    {[row.employer, row.place, row.closes && 'Deadline: ' + row.closes]
                      .filter(Boolean)
                      .join(' · ')}
                  </small>
                </div>
                <div className="career-actions">
                  {row.listing_status==='pending'? <Link href="/admin/discovery">Review in Discovery</Link> : null}
                  <button onClick={() => openEditor(row)} disabled={busy}>
                    {row.listing_status==='pending'?'Edit as draft':'Edit'}
                  </button>
                  {row.listing_status === 'approved' && (
                    <Link href={'/jobs?selected=ext%3A' + row.id}>View live</Link>
                  )}
                  {['approved', 'expired'].includes(row.listing_status) && (
                    <button
                      disabled={busy}
                      onClick={() =>
                        save({ action: 'unpublish', id: row.id }, 'Listing moved to drafts.')
                      }
                    >
                      Unpublish
                    </button>
                  )}
                </div>
              </li>
            ))}
          </ul>
        </>
      )}
    </section>
  );
}
