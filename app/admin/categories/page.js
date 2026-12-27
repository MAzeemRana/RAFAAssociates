'use client';

import { useCallback, useEffect, useState } from 'react';
import { Plus, Pencil, Trash2, ArrowUp, ArrowDown, Check, X } from 'lucide-react';

export default function AdminCategoriesPage() {
  const [categories, setCategories] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const [notice, setNotice] = useState('');
  const [newName, setNewName] = useState('');
  const [renaming, setRenaming] = useState(null);
  const [renameValue, setRenameValue] = useState('');
  const [confirming, setConfirming] = useState(null);
  const [busy, setBusy] = useState(false);

  const load = useCallback(() => {
    setLoading(true);
    fetch('/api/admin/categories')
      .then(async (r) => {
        const json = await r.json();
        if (!r.ok) throw new Error(json.error || 'Couldn’t load categories.');
        return json;
      })
      .then((json) => { setCategories(json.categories || []); setError(''); })
      .catch((err) => setError(err.message))
      .finally(() => setLoading(false));
  }, []);

  useEffect(() => { load(); }, [load]);

  async function request(url, options, success) {
    setBusy(true);
    setError('');
    setNotice('');
    try {
      const response = await fetch(url, options);
      const result = await response.json().catch(() => ({}));
      if (!response.ok) throw new Error(result.error || 'Something went wrong.');
      setNotice(success);
      load();
      return true;
    } catch (err) {
      setError(err.message);
      return false;
    } finally {
      setBusy(false);
    }
  }

  async function add(event) {
    event.preventDefault();
    const name = newName.trim();
    if (!name) return;
    const ok = await request('/api/admin/categories', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ name }),
    }, `Added “${name}”.`);
    if (ok) setNewName('');
  }

  async function rename(category) {
    const name = renameValue.trim();
    if (!name || name === category.name) { setRenaming(null); return; }
    const ok = await request(`/api/admin/categories/${category.id}`, {
      method: 'PUT',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ name }),
    }, `Renamed to “${name}”. Jobs in this category moved with it.`);
    if (ok) setRenaming(null);
  }

  async function remove(category) {
    setConfirming(null);
    await request(`/api/admin/categories/${category.id}`, { method: 'DELETE' }, `Deleted “${category.name}”.`);
  }

  async function move(index, direction) {
    const next = [...categories];
    const target = index + direction;
    if (target < 0 || target >= next.length) return;
    [next[index], next[target]] = [next[target], next[index]];
    setCategories(next);
    setBusy(true);
    try {
      const response = await fetch('/api/admin/categories', {
        method: 'PUT',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ order: next.map((row) => row.name) }),
      });
      if (!response.ok) throw new Error('Couldn’t reorder categories.');
      setNotice('Order saved.');
    } catch (err) {
      setError(err.message);
      load();
    } finally {
      setBusy(false);
    }
  }

  const used = categories.filter((row) => row.jobCount > 0).length;

  return <>
    <header className="admin-header">
      <div>
        <h1>Categories</h1>
        <p>These fill the category filter on the home page and the job board. {used} of {categories.length} in use.</p>
      </div>
    </header>

    {notice && <p className="admin-notice" role="status">{notice}</p>}
    {error && <p className="admin-error" role="alert">{error}</p>}

    <form className="admin-toolbar admin-inline-form" onSubmit={add}>
      <label className="admin-search">
        <Plus size={16} aria-hidden="true"/>
        <span className="sr-only">New category name</span>
        <input value={newName} onChange={(e) => setNewName(e.target.value)} placeholder="Add a category, e.g. Operations" maxLength={60}/>
      </label>
      <button className="button-dark" type="submit" disabled={busy || !newName.trim()}>Add category</button>
    </form>

    {loading ? <p className="admin-loading" role="status">Loading categories…</p>
      : categories.length
        ? <div className="admin-table-scroll">
            <table className="admin-table">
              <thead>
                <tr>
                  <th scope="col">Category</th>
                  <th scope="col">Jobs</th>
                  <th scope="col">Order</th>
                  <th scope="col"><span className="sr-only">Actions</span></th>
                </tr>
              </thead>
              <tbody>
                {categories.map((category, index) => <tr key={category.id}>
                  <td>
                    {renaming === category.id
                      ? <span className="admin-rename">
                          <input
                            value={renameValue}
                            onChange={(e) => setRenameValue(e.target.value)}
                            onKeyDown={(e) => { if (e.key === 'Enter') { e.preventDefault(); rename(category); } if (e.key === 'Escape') setRenaming(null); }}
                            aria-label={`New name for ${category.name}`}
                            maxLength={60}
                            autoFocus
                          />
                          <button className="admin-icon-button" onClick={() => rename(category)} aria-label="Save name" disabled={busy}><Check size={15}/></button>
                          <button className="admin-icon-button" onClick={() => setRenaming(null)} aria-label="Cancel rename"><X size={15}/></button>
                        </span>
                      : <strong>{category.name}</strong>}
                  </td>
                  <td>{category.jobCount}</td>
                  <td className="admin-order">
                    <button className="admin-icon-button" onClick={() => move(index, -1)} disabled={index === 0 || busy} aria-label={`Move ${category.name} up`}><ArrowUp size={15}/></button>
                    <button className="admin-icon-button" onClick={() => move(index, 1)} disabled={index === categories.length - 1 || busy} aria-label={`Move ${category.name} down`}><ArrowDown size={15}/></button>
                  </td>
                  <td className="admin-row-actions">
                    <button className="admin-icon-button" onClick={() => { setRenaming(category.id); setRenameValue(category.name); }} aria-label={`Rename ${category.name}`}><Pencil size={16}/></button>
                    {confirming === category.id
                      ? <span className="admin-confirm">
                          <button onClick={() => remove(category)}>Delete</button>
                          <button onClick={() => setConfirming(null)}>Cancel</button>
                        </span>
                      : <button className="admin-icon-button danger" onClick={() => setConfirming(category.id)} aria-label={`Delete ${category.name}`} disabled={category.jobCount > 0} title={category.jobCount > 0 ? `Move the ${category.jobCount} job(s) first` : undefined}><Trash2 size={16}/></button>}
                  </td>
                </tr>)}
              </tbody>
            </table>
          </div>
        : <p className="admin-empty">No categories yet. Add the first one above.</p>}

    <p className="admin-footnote">Renaming a category also moves every job filed under it. A category holding jobs can’t be deleted until those jobs are moved or removed.</p>
  </>;
}
