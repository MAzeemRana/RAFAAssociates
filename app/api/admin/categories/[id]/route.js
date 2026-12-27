import { NextResponse } from 'next/server';
import { requireAdmin, validateCategoryName } from '../../../../../lib/admin-guard';
import {
  countJobsInCategory,
  deleteCategory,
  getCategory,
  listCategoryRows,
  renameCategory,
} from '../../../../../lib/data/categories';

export const dynamic = 'force-dynamic';

export async function PUT(request, { params }) {
  const { response } = await requireAdmin();
  if (response) return response;

  const { id } = await params;
  const body = await request.json().catch(() => null);
  const { name, error } = validateCategoryName(body?.name);
  if (error) return NextResponse.json({ error }, { status: 400 });

  try {
    const current = await getCategory(id);
    if (!current) return NextResponse.json({ error: 'Category not found.' }, { status: 404 });
    if (current.name === name) return NextResponse.json({ ok: true, name });

    const clash = (await listCategoryRows()).find(
      (row) => row.name.toLowerCase() === name.toLowerCase() && String(row.id) !== String(id)
    );
    if (clash) return NextResponse.json({ error: `“${name}” already exists.` }, { status: 409 });

    await renameCategory(current.name, name);
    return NextResponse.json({ ok: true, name });
  } catch (error_) {
    console.error('Rename category failed:', error_);
    return NextResponse.json({ error: 'We couldn’t rename that category right now.' }, { status: 500 });
  }
}

export async function DELETE(_request, { params }) {
  const { response } = await requireAdmin();
  if (response) return response;

  const { id } = await params;
  try {
    const category = await getCategory(id);
    if (!category) return NextResponse.json({ error: 'Category not found.' }, { status: 404 });

    // Deleting a category with jobs would leave those jobs pointing at nothing.
    const jobs = await countJobsInCategory(category.name);
    if (jobs > 0) {
      return NextResponse.json(
        { error: `${jobs} job${jobs === 1 ? '' : 's'} still use “${category.name}”. Move or delete them first.` },
        { status: 409 }
      );
    }

    await deleteCategory(category.name);
    return NextResponse.json({ ok: true });
  } catch (error) {
    console.error('Delete category failed:', error);
    return NextResponse.json({ error: 'We couldn’t delete that category right now.' }, { status: 500 });
  }
}
