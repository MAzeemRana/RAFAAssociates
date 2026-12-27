import { NextResponse } from 'next/server';
import { listCategories } from '../../../lib/data/categories';

export const dynamic = 'force-dynamic';

export async function GET() {
  try {
    return NextResponse.json({ categories: await listCategories() });
  } catch (error) {
    console.error('Category list failed:', error);
    return NextResponse.json({ categories: [] });
  }
}
