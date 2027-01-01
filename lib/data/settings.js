import { query } from '../neon-db';
export const PUBLIC_KEYS = ['hero_eyebrow', 'hero_heading', 'hero_copy', 'contact_email', 'contact_phone', 'contact_address'];
const DEFAULTS = {
  hero_eyebrow: 'Your next chapter starts here',
  hero_heading: 'Find the role that fits what you already know.',
  hero_copy: 'Search every opening by title, company, or place. Save the ones worth a second look and apply directly with the provider.',
  contact_email: '', contact_phone: '', contact_address: '',
};
export async function getSettings() {
  const values = { ...DEFAULTS };
  try {
    const rows = await query('SELECT key, value FROM public.site_settings');
    for (const row of rows) if (row.key in values) values[row.key] = row.value;
  } catch (error) {
    console.error('Could not read site settings, using defaults:', error?.message || error);
  }
  return values;
}
export async function saveSettings(patch) {
  const entries = Object.entries(patch).filter(([key]) => PUBLIC_KEYS.includes(key));
  for (const [key, value] of entries) await query('INSERT INTO public.site_settings (key, value) VALUES ($1, $2) ON CONFLICT (key) DO UPDATE SET value = EXCLUDED.value', [key, String(value ?? '')]);
}
