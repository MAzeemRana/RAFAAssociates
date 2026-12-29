import { query } from '../neon-db';
import { auth } from '../auth/server';
export const canManageUsers = () => true;
export async function listUsers() {
  const { data, error } = await auth.admin.listUsers({ query: { limit: 200 } });
  if (error) throw error;
  const roles = await query('SELECT user_id, role, created_at FROM public.user_roles');
  const roleMap = new Map(roles.map((row) => [String(row.user_id), row]));
  return (data?.users || []).map((user) => {
    const roleRow = roleMap.get(String(user.id));
    return { id: String(user.id), full_name: user.name || '', email: user.email || '', role: roleRow?.role === 'admin' ? 'admin' : 'user', created_at: user.createdAt || roleRow?.created_at || null };
  });
}
export async function countAdmins() {
  const rows = await query("SELECT COUNT(*)::int AS count FROM public.user_roles WHERE role = 'admin'");
  return rows[0]?.count || 0;
}
export async function setUserRole(id, role) {
  await query('INSERT INTO public.user_roles (user_id, role, updated_at) VALUES ($1, $2, NOW()) ON CONFLICT (user_id) DO UPDATE SET role = EXCLUDED.role, updated_at = NOW()', [String(id), role]);
}
export async function deleteUser() {
  throw new Error('Delete authentication accounts through the Neon Auth dashboard.');
}
