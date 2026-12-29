import { query } from '../neon-db';
const FALLBACK = ['Engineering', 'Design', 'Marketing', 'Data & Analytics', 'People', 'Customer Success', 'Finance'];
export async function listCategories() {
  const rows = await query('SELECT name FROM public.categories ORDER BY sort_order, name');
  return rows.length ? rows.map((row) => row.name) : FALLBACK;
}
export async function listCategoryRows() {
  return query('SELECT * FROM public.categories ORDER BY sort_order, name');
}
export async function getCategory(id) {
  const rows = await query('SELECT * FROM public.categories WHERE id = $1 LIMIT 1', [id]);
  return rows[0] || null;
}
export async function countJobsInCategory(name) {
  const rows = await query('SELECT COUNT(*)::int AS count FROM public.jobs WHERE category = $1', [name]);
  return rows[0]?.count || 0;
}
export async function createCategory(name) {
  await query('INSERT INTO public.categories (name, sort_order) VALUES ($1, (SELECT COALESCE(MAX(sort_order),0)+1 FROM public.categories))', [name]);
}
export async function renameCategory(from, to) {
  await query('UPDATE public.jobs SET category = $1 WHERE category = $2', [to, from]);
  await query('UPDATE public.categories SET name = $1 WHERE name = $2', [to, from]);
}
export async function deleteCategory(name) {
  await query('DELETE FROM public.categories WHERE name = $1', [name]);
}
export async function reorderCategories(names) {
  for (const [index, name] of names.entries()) await query('UPDATE public.categories SET sort_order = $1 WHERE name = $2', [index + 1, name]);
}
