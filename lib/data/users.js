import { hasSupabase } from '../config';
import { getSupabaseServer } from '../supabase/server';
import { SUPABASE_SERVICE_ROLE_KEY } from '../supabase/admin';

// Account management. On Supabase, users live in auth.users, which the anon key
// cannot read, so this only works when the service role key is configured.
export const canManageUsers = () => !hasSupabase() || Boolean(SUPABASE_SERVICE_ROLE_KEY);

export async function listUsers() {
  if (hasSupabase()) {
    const admin = await (await import('../supabase/admin')).getSupabaseAdmin();
    if (!admin) throw new Error('Set SUPABASE_SERVICE_ROLE_KEY to manage accounts on Supabase.');
    const { data, error } = await admin.auth.admin.listUsers({ page: 1, perPage: 200 });
    if (error) throw error;
    return (data.users || []).map((user) => ({
      id: user.id,
      full_name: user.user_metadata?.full_name || '',
      email: user.email,
      role: user.app_metadata?.role === 'admin' ? 'admin' : 'user',
      created_at: user.created_at,
    }));
  }
  const { default: db } = await import('../db');
  return db.prepare('SELECT id, full_name, email, role, created_at FROM users ORDER BY created_at DESC').all();
}

export async function countAdmins() {
  if (hasSupabase()) return (await listUsers()).filter((user) => user.role === 'admin').length;
  const { default: db } = await import('../db');
  return db.prepare("SELECT COUNT(*) c FROM users WHERE role = 'admin'").get().c;
}

export async function setUserRole(id, role) {
  if (hasSupabase()) {
    const admin = await (await import('../supabase/admin')).getSupabaseAdmin();
    if (!admin) throw new Error('Set SUPABASE_SERVICE_ROLE_KEY to manage accounts on Supabase.');
    const { data, error } = await admin.auth.admin.getUserById(id);
    if (error) throw error;
    const { error: updateError } = await admin.auth.admin.updateUserById(id, {
      app_metadata: { ...data.user.app_metadata, role },
    });
    if (updateError) throw updateError;
    return;
  }
  const { default: db } = await import('../db');
  db.prepare('UPDATE users SET role = ? WHERE id = ?').run(role, id);
}

export async function deleteUser(id) {
  if (hasSupabase()) {
    const admin = await (await import('../supabase/admin')).getSupabaseAdmin();
    if (!admin) throw new Error('Set SUPABASE_SERVICE_ROLE_KEY to manage accounts on Supabase.');
    const { error } = await admin.auth.admin.deleteUser(id);
    if (error) throw error;
    return;
  }
  // Sessions and saved jobs cascade; applications keep the row with a null user.
  const { default: db } = await import('../db');
  db.prepare('DELETE FROM users WHERE id = ?').run(id);
}
