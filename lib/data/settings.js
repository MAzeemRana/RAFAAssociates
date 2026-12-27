import { hasSupabase } from '../config';
import { getSupabaseServer } from '../supabase/server';

export const PUBLIC_KEYS = ['hero_eyebrow', 'hero_heading', 'hero_copy', 'contact_email', 'contact_phone', 'contact_address'];

const DEFAULTS = {
  hero_eyebrow: 'Your next chapter starts here',
  hero_heading: 'Find the role that fits what you already know.',
  hero_copy: 'Search every opening by title, company, or place. Save the ones worth a second look and apply without leaving the page.',
  contact_email: '',
  contact_phone: '',
  contact_address: '',
};

export async function getSettings() {
  const values = { ...DEFAULTS };
  try {
    if (hasSupabase()) {
      const supabase = await getSupabaseServer();
      const { data, error } = await supabase.from('site_settings').select('key, value');
      if (error) throw error;
      for (const row of data || []) if (row.key in values) values[row.key] = row.value;
    } else {
      const { default: db } = await import('../db');
      for (const row of db.prepare('SELECT key, value FROM site_settings').all()) {
        if (row.key in values) values[row.key] = row.value;
      }
    }
  } catch (error) {
    // A missing settings table should not take the home page down.
    console.error('Could not read site settings, using defaults:', error?.message || error);
  }
  return values;
}

export async function saveSettings(patch) {
  const entries = Object.entries(patch).filter(([key]) => PUBLIC_KEYS.includes(key));
  if (!entries.length) return;

  if (hasSupabase()) {
    const supabase = await getSupabaseServer();
    const { error } = await supabase
      .from('site_settings')
      .upsert(entries.map(([key, value]) => ({ key, value })), { onConflict: 'key' });
    if (error) throw error;
    return;
  }
  const { default: db } = await import('../db');
  const statement = db.prepare(
    'INSERT INTO site_settings (key, value) VALUES (?, ?) ON CONFLICT(key) DO UPDATE SET value = excluded.value'
  );
  db.exec('BEGIN');
  try {
    for (const [key, value] of entries) statement.run(key, value);
    db.exec('COMMIT');
  } catch (error) {
    db.exec('ROLLBACK');
    throw error;
  }
}
