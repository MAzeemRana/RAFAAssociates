import { query } from '../neon-db';

let initialized = false;
export async function ensureWorkspace() {
  if (initialized) return;
  const [schema] = await query("SELECT to_regclass('public.career_items') IS NOT NULL AS available");
  if (!schema.available)
    await query(`CREATE TABLE IF NOT EXISTS public.career_items (
   user_id text NOT NULL, section text NOT NULL, item text NOT NULL,
   value jsonb NOT NULL, updated_at timestamptz NOT NULL DEFAULT now(),
   PRIMARY KEY(user_id, section, item)
 )`);
  initialized = true;
}
export async function putItem(userId, section, item, value) {
  await ensureWorkspace();
  if (value === null)
    return query('DELETE FROM public.career_items WHERE user_id=$1 AND section=$2 AND item=$3', [
      userId,
      section,
      item,
    ]);
  return query(
    `INSERT INTO public.career_items(user_id,section,item,value) VALUES ($1,$2,$3,$4::jsonb)
 ON CONFLICT(user_id,section,item) DO UPDATE SET value=excluded.value,updated_at=now()`,
    [userId, section, item, JSON.stringify(value)],
  );
}
export async function getWorkspace(userId) {
  await ensureWorkspace();
  const records = await query(
    "SELECT section,item,CASE WHEN section='resume' THEN '{}'::jsonb ELSE value END AS value,updated_at FROM public.career_items WHERE user_id=$1 AND section!='bookmark' ORDER BY updated_at DESC",
    [userId],
  );
  const applied = await query(
    `SELECT DISTINCT ON (a.job_id) a.job_id,j.title,j.company,a.created_at FROM public.applications a JOIN public.jobs j ON a.job_id=j.id WHERE a.user_id=$1 AND NOT j.is_demo ORDER BY a.job_id,a.created_at DESC`,
    [userId],
  );
  return { records, applied };
}
