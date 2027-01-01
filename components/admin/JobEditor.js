'use client';

import { useEffect, useRef, useState } from 'react';
import { X } from 'lucide-react';

const BLANK = {
  id: '', title: '', company: '', category: '', location: '',
  workplace: 'Remote', employment_type: 'Full-time', salary_min: '', salary_max: '',
  currency: 'USD', description: '', requirements: '', tags: '', posted_at: new Date().toISOString().slice(0, 10),
  apply_url: '',
  featured: false, is_demo: false,
};

export default function JobEditor({ job, onClose, onSaved }) {
  const editing = Boolean(job);
  const [form, setForm] = useState(BLANK);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');
  const [categories, setCategories] = useState([]);
  const dialogRef = useRef(null);

  useEffect(() => {
    fetch('/api/categories')
      .then((r) => (r.ok ? r.json() : { categories: [] }))
      .then((data) => {
        const list = data.categories || [];
        setCategories(list);
        setForm((prev) => (prev.category || !list.length ? prev : { ...prev, category: list[0] }));
      })
      .catch(() => setCategories([]));
  }, []);

  useEffect(() => {
    if (job) {
      setForm({
        ...job,
        salary_min: job.salary_min ?? '',
        salary_max: job.salary_max ?? '',
        requirements: (job.requirements || []).join('\n'),
        tags: (job.tags || []).join(', '),
      });
    } else {
      setForm(BLANK);
    }
    setError('');
  }, [job]);

  const closeRef = useRef(onClose);
  closeRef.current = onClose;

  useEffect(() => {
    const dialog = dialogRef.current;
    const previouslyFocused = document.activeElement;
    dialog?.querySelector('input')?.focus();

    function onKeyDown(event) {
      if (event.key === 'Escape') {
        closeRef.current();
        return;
      }
      if (event.key !== 'Tab' || !dialog) return;
      const focusable = dialog.querySelectorAll(
        'a[href], button:not([disabled]), input:not([disabled]), select:not([disabled]), textarea:not([disabled]), [tabindex]:not([tabindex="-1"])'
      );
      if (!focusable.length) return;
      const first = focusable[0];
      const last = focusable[focusable.length - 1];
      if (event.shiftKey && document.activeElement === first) {
        event.preventDefault();
        last.focus();
      } else if (!event.shiftKey && document.activeElement === last) {
        event.preventDefault();
        first.focus();
      }
    }

    document.addEventListener('keydown', onKeyDown);
    return () => {
      document.removeEventListener('keydown', onKeyDown);
      if (previouslyFocused instanceof HTMLElement) previouslyFocused.focus();
    };
  }, []);

  function set(key, value) {
    setForm((prev) => ({ ...prev, [key]: value }));
  }

  async function submit(event) {
    event.preventDefault();
    setBusy(true);
    setError('');
    try {
      const response = await fetch(editing ? `/api/admin/jobs/${job.id}` : '/api/admin/jobs', {
        method: editing ? 'PUT' : 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(form),
      });
      const result = await response.json();
      if (!response.ok) throw new Error(result.error || 'We couldn’t save that job.');
      onSaved();
      onClose();
    } catch (err) {
      setError(err.message);
    } finally {
      setBusy(false);
    }
  }

  return <div className="admin-modal-backdrop" role="presentation" onMouseDown={(e) => { if (e.target === e.currentTarget) onClose(); }}>
    <div ref={dialogRef} className="admin-modal" role="dialog" aria-modal="true" aria-labelledby="job-editor-title">
      <div className="admin-modal-head">
        <h2 id="job-editor-title">{editing ? 'Edit job' : 'New job'}</h2>
        <button type="button" className="admin-icon-button" onClick={onClose} aria-label="Close"><X size={18}/></button>
      </div>

      <form className="admin-form" onSubmit={submit}>
        <div className="admin-form-grid">
          <label>Job id<input value={form.id} onChange={(e) => set('id', e.target.value.toLowerCase().replace(/[^a-z0-9-]/g, '-'))} placeholder="j-009" required disabled={editing} maxLength={60}/></label>
          <label>Posted date<input type="date" value={form.posted_at} onChange={(e) => set('posted_at', e.target.value)} required/></label>
          <label className="wide">Title<input value={form.title} onChange={(e) => set('title', e.target.value)} required maxLength={120}/></label>
          <label>Company<input value={form.company} onChange={(e) => set('company', e.target.value)} required maxLength={120}/></label>
          <label>Category<select value={form.category} onChange={(e) => set('category', e.target.value)}>{categories.length ? categories.map((c) => <option key={c}>{c}</option>) : <option value="">Loading…</option>}</select></label>
          <label>Location<input value={form.location} onChange={(e) => set('location', e.target.value)} placeholder="Remote, United States" required maxLength={120}/></label>
          <label>Work style<select value={form.workplace} onChange={(e) => set('workplace', e.target.value)}><option>Remote</option><option>Hybrid</option><option>On-site</option></select></label>
          <label>Employment type<input value={form.employment_type} onChange={(e) => set('employment_type', e.target.value)} maxLength={40}/></label>
          <label>Currency<input value={form.currency} onChange={(e) => set('currency', e.target.value.toUpperCase())} maxLength={3}/></label>
          <label>Salary min<input type="number" value={form.salary_min} onChange={(e) => set('salary_min', e.target.value)} min="0"/></label>
          <label>Salary max<input type="number" value={form.salary_max} onChange={(e) => set('salary_max', e.target.value)} min="0"/></label>
          <label className="wide">Official application URL
            <input type="url" value={form.apply_url || ''} onChange={(e) => set('apply_url', e.target.value)} placeholder="https://employer.example/jobs/role" maxLength={2048}/>
            <small>Applicants go directly to this link. Leave blank to use the website application form.</small>
          </label>
          <label className="wide">Description<textarea rows="4" value={form.description} onChange={(e) => set('description', e.target.value)} required maxLength={4000}/></label>
          <label className="wide">Requirements (one per line)<textarea rows="4" value={form.requirements} onChange={(e) => set('requirements', e.target.value)} required/></label>
          <label className="wide">Tags (comma separated)<input value={form.tags} onChange={(e) => set('tags', e.target.value)} placeholder="React, TypeScript, Growth" required/></label>
        </div>

        <div className="admin-check-row">
          <label><input type="checkbox" checked={form.featured} onChange={(e) => set('featured', e.target.checked)}/> Featured</label>
          <label><input type="checkbox" checked={form.is_demo} onChange={(e) => set('is_demo', e.target.checked)}/> Mark as sample data</label>
        </div>

        {error && <p className="admin-error" role="alert">{error}</p>}

        <div className="admin-form-actions">
          <button type="button" className="button-secondary" onClick={onClose}>Cancel</button>
          <button type="submit" className="button-dark" disabled={busy}>{busy ? 'Saving…' : editing ? 'Save changes' : 'Create job'}</button>
        </div>
      </form>
    </div>
  </div>;
}
