import { NextResponse } from 'next/server';
import { getSettings } from '../../../lib/data/settings';

export const dynamic = 'force-dynamic';

export async function GET() {
  return NextResponse.json({ settings: await getSettings() });
}
