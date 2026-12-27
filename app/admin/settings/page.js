'use client';

import { useEffect, useState } from 'react';
import Link from 'next/link';
import { Save } from 'lucide-react';

const FIELDS = [
  ['hero_eyebrow', 'Hero label', 'Small line above the main heading.', 'input'],
  ['hero_heading', 'Hero heading', 'The big line on the home page.', 'input'],
  ['hero_copy', 'Hero paragraph', 'The sentence under the heading.', 'textarea'],
  ['contact_email', 'Contact email', 'Shown on the contact page.', 'input'],
  ['contact_phone', 'Contact phone', 'Optional. Leave blank to hide.', 'input'],
  ['contact_address', 'Contact address', 'Optional. Leave blank to hide.', 'input'],
];

export default function AdminSettingsPage() {
  const [values, setValues] = useState(null);
  const [error, setError] = useState('');
  const [notice, setNotice] = useState('');
  const [busy, setBusy] = useState(false);

  useEffect(() => {
    fetch('/api/admin/settings')
      .then(async (r) => {
        const json = await r.json();
        if (!r.ok) throw new Error(json.error || 'Couldn’t load the site text.');
        return json;
      })
      .then((json) => setValues(json.settings))
      .catch((err) => setError(err.message));
  }, []);

  async function save(event) {
    event.preventDefault();
    setBusy(true);
    setError('');
    setNotice('');
    try {
      const response = await fetch('/api/admin/settings', {
        method: 'PUT',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(values),
      });
      const result = await response.json();
      if (!response.ok) throw new Error(result.error || 'Couldn’t save.');
      setValues(result.settings);
      setNotice('Saved. The home page and contact page now use this text.');
    } catch (err) {
      setError(err.message);
    } finally {
      setBusy(false);
    }
  }

  if (error && !values) return <div className="admin-error" role="alert">{error}</div>;
  if (!values) return <div className="admin-loading" role="status">Loading site text…</div>;

  return <>
    <header className="admin-header">
      <div>
        <h1>Site content</h1>
        <p>The words visitors read first. Changes show up on the home page and contact page.</p>
      </div>
    </header>

    {notice && <p className="admin-notice" role="status">{notice}</p>}
    {error && <p className="admin-error" role="alert">{error}</p>}

    <form className="admin-form" onSubmit={save}>
      <div className="admin-form-grid">
        {FIELDS.map(([key, label, hint, type]) => <label key={key} className={type === 'textarea' ? 'wide' : undefined}>
          {label}
          {type === 'textarea'
            ? <textarea rows="3" value={values[key] ?? ''} onChange={(e) => setValues((prev) => ({ ...prev, [key]: e.target.value }))} maxLength={400}/>
            : <input value={values[key] ?? ''} onChange={(e) => setValues((prev) => ({ ...prev, [key]: e.target.value }))} maxLength={key === 'hero_copy' ? 400 : 140}/>}
          <span className="admin-sub">{hint}</span>
        </label>)}
      </div>

      <div className="admin-form-actions">
        <Link href="/" className="button-secondary">Preview home page</Link>
        <button className="button-dark" type="submit" disabled={busy}><Save size={16} aria-hidden="true"/>{busy ? 'Saving…' : 'Save changes'}</button>
      </div>
    </form>
  </>;
}
