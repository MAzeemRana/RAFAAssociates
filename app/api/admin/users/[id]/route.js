import { NextResponse } from 'next/server';
import { requireAdmin } from '../../../../../lib/admin-guard';
import { canManageUsers, countAdmins, deleteUser, listUsers, setUserRole } from '../../../../../lib/data/users';

export const dynamic = 'force-dynamic';

const ROLES = ['user', 'admin'];

export async function PUT(request, { params }) {
  const { user, response } = await requireAdmin();
  if (response) return response;

  const { id } = await params;
  const body = await request.json().catch(() => null);
  const role = String(body?.role || '');
  if (!ROLES.includes(role)) return NextResponse.json({ error: 'Pick either user or admin.' }, { status: 400 });

  // Losing the last admin would lock everyone out of this panel.
  if (role === 'user' && String(id) === String(user.id)) {
    return NextResponse.json({ error: 'You can’t remove your own admin access.' }, { status: 400 });
  }

  try {
    const target = (await listUsers()).find((row) => String(row.id) === String(id));
    if (!target) return NextResponse.json({ error: 'Account not found.' }, { status: 404 });
    if (target.role === 'admin' && role === 'user' && (await countAdmins()) <= 1) {
      return NextResponse.json({ error: 'Keep at least one admin account.' }, { status: 400 });
    }
    await setUserRole(id, role);
    return NextResponse.json({ ok: true });
  } catch (error) {
    console.error('Update user role failed:', error);
    return NextResponse.json({ error: 'We couldn’t update that account right now.' }, { status: 500 });
  }
}

export async function DELETE(_request, { params }) {
  const { user, response } = await requireAdmin();
  if (response) return response;

  const { id } = await params;
  if (String(id) === String(user.id)) {
    return NextResponse.json({ error: 'You can’t delete your own account here.' }, { status: 400 });
  }

  try {
    const target = (await listUsers()).find((row) => String(row.id) === String(id));
    if (!target) return NextResponse.json({ error: 'Account not found.' }, { status: 404 });
    if (target.role === 'admin' && (await countAdmins()) <= 1) {
      return NextResponse.json({ error: 'Keep at least one admin account.' }, { status: 400 });
    }
    await deleteUser(id);
    return NextResponse.json({ ok: true });
  } catch (error) {
    console.error('Delete user failed:', error);
    return NextResponse.json({ error: 'We couldn’t delete that account right now.' }, { status: 500 });
  }
}
