import { query } from '../neon-db';
export const canManageUsers = () => true;
export async function listUsers() {
  // Managed Auth user records are maintained by Neon. This query intentionally
  // returns role assignments only; email/name fields are not duplicated here.
  const rows = await query('SELECT user_id AS id, role, created_at FROM public.user_roles ORDER BY created_at DESC');
  return rows.map((row) => ({ ...row, full_name: '', email: '' }));
}
export async function countAdmins() {
  const rows = await query("SELECT COUNT(*)::int AS count FROM public.user_roles WHERE role = 'admin'");
  return rows[0]?.count || 0;
}
export async function setUserRole(id, role) {
  await query('INSERT INTO public.user_roles (user_id, role, updated_at) VALUES ($1, $2, NOW()) ON CONFLICT (user_id) DO UPDATE SET role = EXCLUDED.role, updated_at = NOW()', [String(id), role]);
}
export async function deleteUser(id) {
  await query('DELETE FROM public.user_roles WHERE user_id = $1', [String(id)]);
  await query('DELETE FROM public.saved_jobs WHERE user_id = $1', [String(id)]);
  await query('UPDATE public.applications SET user_id = NULL WHERE user_id = $1', [String(id)]);
}
