import { currentUser } from '../../../lib/session';
import { ensureWorkspace, putItem } from '../../../lib/data/workspace';
import { query } from '../../../lib/neon-db';
const maxSize = 2 * 1024 * 1024;
export async function GET() {
  const user = await currentUser();
  if (!user) return new Response(null, { status: 401 });
  await ensureWorkspace();
  const [file] = await query(
    "SELECT value FROM public.career_items WHERE user_id=$1 AND section='resume' AND item='file'",
    [user.id],
  );
  if (!file) return new Response(null, { status: 404 });
  return new Response(Buffer.from(file.value.data, 'base64'), {
    headers: {
      'Content-Type': 'application/pdf',
      'Content-Disposition': 'attachment; filename="resume.pdf"',
      'Cache-Control': 'private, no-store',
    },
  });
}
export async function POST(req) {
  const user = await currentUser();
  if (!user) return Response.json({ error: 'Sign in first.' }, { status: 401 });
  if (
    req.headers.get('content-type') !== 'application/pdf' ||
    Number(req.headers.get('content-length')) > maxSize
  )
    return Response.json({ error: 'Choose a PDF up to 2 MB.' }, { status: 400 });
  const bytes = Buffer.from(await req.arrayBuffer());
  if (bytes.length > maxSize || bytes.subarray(0, 5).toString() !== '%PDF-')
    return Response.json({ error: 'Choose a valid PDF up to 2 MB.' }, { status: 400 });
  await putItem(user.id, 'resume', 'file', { data: bytes.toString('base64') });
  return Response.json({ ok: true });
}
export async function DELETE() {
  const user = await currentUser();
  if (!user) return Response.json({ error: 'Sign in first.' }, { status: 401 });
  await putItem(user.id, 'resume', 'file', null);
  return Response.json({ ok: true });
}
