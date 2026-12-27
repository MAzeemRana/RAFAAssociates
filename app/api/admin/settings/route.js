import { NextResponse } from 'next/server';
import { requireAdmin } from '../../../../lib/admin-guard';
import { PUBLIC_KEYS, getSettings, saveSettings } from '../../../../lib/data/settings';

export const dynamic = 'force-dynamic';

const LIMITS = { hero_eyebrow: 80, hero_heading: 140, hero_copy: 400, contact_email: 254, contact_phone: 40, contact_address: 200 };

export async function GET() {
  const { response } = await requireAdmin();
  if (response) return response;
  try {
    return NextResponse.json({ settings: await getSettings() });
  } catch (error) {
    console.error('Read settings failed:', error);
    return NextResponse.json({ error: 'We couldn’t load the site text right now.' }, { status: 500 });
  }
}

export async function PUT(request) {
  const { response } = await requireAdmin();
  if (response) return response;

  const body = await request.json().catch(() => null);
  if (!body || typeof body !== 'object') {
    return NextResponse.json({ error: 'Send the fields you want to save.' }, { status: 400 });
  }

  const patch = {};
  for (const key of PUBLIC_KEYS) {
    if (!(key in body)) continue;
    const value = String(body[key] ?? '').trim();
    if (value.length > LIMITS[key]) {
      return NextResponse.json({ error: `That field is longer than ${LIMITS[key]} characters.` }, { status: 400 });
    }
    if (key === 'contact_email' && value && !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(value)) {
      return NextResponse.json({ error: 'Enter a valid contact email address.' }, { status: 400 });
    }
    patch[key] = value;
  }

  if (!Object.keys(patch).length) {
    return NextResponse.json({ error: 'Nothing to save.' }, { status: 400 });
  }

  try {
    await saveSettings(patch);
    return NextResponse.json({ ok: true, settings: await getSettings() });
  } catch (error) {
    console.error('Save settings failed:', error);
    return NextResponse.json({ error: 'We couldn’t save the site text right now.' }, { status: 500 });
  }
}
