import { NextResponse } from 'next/server';
import { requireAdmin, validateCategoryName } from '../../../../lib/admin-guard';
import {
  countJobsInCategory,
  createCategory,
  listCategoryRows,
  reorderCategories,
} from '../../../../lib/data/categories';

export const dynamic = 'force-dynamic';

export async function GET() {
  const { response } = await requireAdmin();
  if (response) return response;
  try {
    const rows = await listCategoryRows();
    const withCounts = await Promise.all(
      rows.map(async (row) => ({ ...row, jobCount: await countJobsInCategory(row.name) }))
    );
    return NextResponse.json({ categories: withCounts });
  } catch (error) {
    console.error('Admin category list failed:', error);
    return NextResponse.json({ error: 'We couldn’t load categories right now.' }, { status: 500 });
  }
}

export async function POST(request) {
  const { response } = await requireAdmin();
  if (response) return response;

  const body = await request.json().catch(() => null);
  const { name, error } = validateCategoryName(body?.name);
  if (error) return NextResponse.json({ error }, { status: 400 });

  try {
    const existing = (await listCategoryRows()).find((row) => row.name.toLowerCase() === name.toLowerCase());
    if (existing) return NextResponse.json({ error: `“${name}” already exists.` }, { status: 409 });
    await createCategory(name);
    return NextResponse.json({ ok: true, name }, { status: 201 });
  } catch (error_) {
    console.error('Create category failed:', error_);
    return NextResponse.json({ error: 'We couldn’t add that category right now.' }, { status: 500 });
  }
}

export async function PUT(request) {
  const { response } = await requireAdmin();
  if (response) return response;

  const body = await request.json().catch(() => null);
  const names = Array.isArray(body?.order) ? body.order.map((name) => String(name)) : [];
  if (!names.length) return NextResponse.json({ error: 'Send the category names in order.' }, { status: 400 });

  try {
    await reorderCategories(names);
    return NextResponse.json({ ok: true });
  } catch (error) {
    console.error('Reorder categories failed:', error);
    return NextResponse.json({ error: 'We couldn’t reorder categories right now.' }, { status: 500 });
  }
}
