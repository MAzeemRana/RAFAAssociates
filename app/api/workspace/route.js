import { currentUser } from '../../../lib/session';
import { query } from '../../../lib/neon-db';
import { ensureWorkspace, getWorkspace, putItem } from '../../../lib/data/workspace';
import { rateLimit, clientKey } from '../../../lib/rate-limit';
const fail = (error, status = 400) => Response.json({ error }, { status });
export async function GET(request) {
  const user = await currentUser();
  if (!user) return fail('Please sign in.', 401);
  try {
    if (new URL(request.url).searchParams.has('team')) {
      if (user.role !== 'admin') return fail('Access denied', 403);
      await ensureWorkspace();
      return Response.json(
        await query(
          "SELECT * FROM public.career_items WHERE section IN ('message','reply','review') ORDER BY updated_at DESC",
        ),
      );
    }
    return Response.json(await getWorkspace(user.id), {
      headers: { 'Cache-Control': 'private, no-store' },
    });
  } catch {
    return fail('Unable to load your workspace.', 503);
  }
}
export async function POST(request) {
  const user = await currentUser();
  if (!user) return fail('Please sign in.', 401);
  if (!request.headers.get('content-type')?.startsWith('application/json')) return fail('JSON required');
  const body = await request.json().catch(() => null);
  if (!body || typeof body !== 'object') return fail('Invalid request');
  const { section, item = 'current', value } = body;
  if (typeof item !== 'string' || !item || item.length > 300 || JSON.stringify(body).length > 30000)
    return fail('Invalid item');
  const allowed = [
    'profile',
    'preferences',
    'track',
    'hide',
    'alert',
    'seen',
    'message',
    'reply',
    'review',
    'moderate',
  ];
  if (!allowed.includes(section)) return fail('Unknown action');
  if (['reply', 'moderate'].includes(section) && user.role !== 'admin')
    return fail('Access denied', 403);
  try {
    let owner = user.id,
      key = item,
      record = value;
    if (section === 'moderate') {
      await ensureWorkspace();
      await query(
        "UPDATE public.career_items SET value=jsonb_set(value,'{published}',$3::jsonb) WHERE user_id=$1 AND section='review' AND item=$2",
        [body.owner, item, JSON.stringify(value === true)],
      );
      return Response.json({ ok: true });
    }
    if (['message', 'reply'].includes(section)) {
      if (!rateLimit(clientKey(request, 'inbox'), { limit: 20, windowMs: 60000 }).ok)
        return fail('Please wait before sending again.', 429);
      if (typeof value !== 'string' || !value.trim() || value.length > 2500)
        return fail('Enter a message up to 2,500 characters.');
      if (section === 'reply') {
        const [thread] = await query(
          "SELECT user_id FROM public.career_items WHERE section='message' AND item=$1",
          [item],
        );
        if (!thread) return fail('Conversation unavailable');
        owner = thread.user_id;
      }
      key = crypto.randomUUID();
      record = {
        text: value.trim(),
        sender: section === 'reply' ? 'CareerDNA team' : user.fullName || 'Member',
      };
    } else if (section === 'review') {
      if (
        !Number.isInteger(value?.rating) ||
        value.rating < 1 ||
        value.rating > 5 ||
        typeof value.text !== 'string' ||
        !value.text.trim() ||
        value.text.length > 1200
      )
        return fail('Add a rating and review.');
      record = { rating: value.rating, text: value.text.trim(), published: false };
    } else if (section === 'seen') {
      record = new Date().toISOString();
    } else if (section === 'hide') {
      record = value ? true : null;
    } else if (value !== null) {
      if (
        typeof value !== 'object' ||
        Array.isArray(value) ||
        Object.values(value).some((x) => typeof x !== 'string')
      )
        return fail('Invalid fields');
      if (section === 'track' && !['Applied', 'Interviews', 'Archived'].includes(value.stage))
        return fail('Unknown stage');
      if (['preferences', 'profile'].includes(section)) key = 'current';
    }
    await putItem(owner, section, key, record);
    return Response.json({ ok: true });
  } catch {
    return fail('Unable to save changes. Please retry.', 503);
  }
}
