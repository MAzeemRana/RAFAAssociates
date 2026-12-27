import { hasSupabase } from '../config';
import { getSupabaseServer } from '../supabase/server';

const FALLBACK = ['Engineering', 'Design', 'Marketing', 'Data & Analytics', 'People', 'Customer Success', 'Finance'];

// Public read: the job board and home page both need this, so it must work
// without an admin session.
export async function listCategories() {
  if (hasSupabase()) {
    const supabase = await getSupabaseServer();
    const { data, error } = await supabase.from('categories').select('name, sort_order').order('sort_order').order('name');
    if (error) throw error;
    return (data || []).map((row) => row.name);
  }
  const { default: db } = await import('../db');
  const rows = db.prepare('SELECT name FROM categories ORDER BY sort_order, name').all();
  return rows.length ? rows.map((row) => row.name) : FALLBACK;
}

export async function listCategoryRows() {
  if (hasSupabase()) {
    const supabase = await getSupabaseServer();
    const { data, error } = await supabase.from('categories').select('*').order('sort_order').order('name');
    if (error) throw error;
    return data || [];
  }
  const { default: db } = await import('../db');
  return db.prepare('SELECT * FROM categories ORDER BY sort_order, name').all();
}

export async function getCategory(id) {
  if (hasSupabase()) {
    const supabase = await getSupabaseServer();
    const { data, error } = await supabase.from('categories').select('*').eq('id', id).maybeSingle();
    if (error) throw error;
    return data;
  }
  const { default: db } = await import('../db');
  return db.prepare('SELECT * FROM categories WHERE id = ?').get(id) || null;
}

export async function countJobsInCategory(name) {
  if (hasSupabase()) {
    const supabase = await getSupabaseServer();
    const { count } = await supabase.from('jobs').select('*', { count: 'exact', head: true }).eq('category', name);
    return count || 0;
  }
  const { default: db } = await import('../db');
  return db.prepare('SELECT COUNT(*) c FROM jobs WHERE category = ?').get(name).c;
}

export async function createCategory(name) {
  if (hasSupabase()) {
    const supabase = await getSupabaseServer();
    const { count } = await supabase.from('categories').select('*', { count: 'exact', head: true });
    const { error } = await supabase.from('categories').insert({ name, sort_order: (count || 0) + 1 });
    if (error) throw error;
    return;
  }
  const { default: db } = await import('../db');
  const { next } = db.prepare('SELECT COALESCE(MAX(sort_order), 0) + 1 AS next FROM categories').get();
  db.prepare('INSERT INTO categories (name, sort_order) VALUES (?, ?)').run(name, next);
}

// Renaming has to move the jobs too, or they would point at a category that no
// longer exists.
export async function renameCategory(from, to) {
  if (hasSupabase()) {
    const supabase = await getSupabaseServer();
    const { error: jobError } = await supabase.from('jobs').update({ category: to }).eq('category', from);
    if (jobError) throw jobError;
    const { error } = await supabase.from('categories').update({ name: to }).eq('name', from);
    if (error) throw error;
    return;
  }
  const { default: db } = await import('../db');
  db.exec('BEGIN');
  try {
    db.prepare('UPDATE jobs SET category = ? WHERE category = ?').run(to, from);
    db.prepare('UPDATE categories SET name = ? WHERE name = ?').run(to, from);
    db.exec('COMMIT');
  } catch (error) {
    db.exec('ROLLBACK');
    throw error;
  }
}

export async function deleteCategory(name) {
  if (hasSupabase()) {
    const supabase = await getSupabaseServer();
    const { error } = await supabase.from('categories').delete().eq('name', name);
    if (error) throw error;
    return;
  }
  const { default: db } = await import('../db');
  db.prepare('DELETE FROM categories WHERE name = ?').run(name);
}

export async function reorderCategories(names) {
  if (hasSupabase()) {
    const supabase = await getSupabaseServer();
    for (const [index, name] of names.entries()) {
      const { error } = await supabase.from('categories').update({ sort_order: index + 1 }).eq('name', name);
      if (error) throw error;
    }
    return;
  }
  const { default: db } = await import('../db');
  db.exec('BEGIN');
  try {
    const update = db.prepare('UPDATE categories SET sort_order = ? WHERE name = ?');
    names.forEach((name, index) => update.run(index + 1, name));
    db.exec('COMMIT');
  } catch (error) {
    db.exec('ROLLBACK');
    throw error;
  }
}
