import { query } from '../neon-db';
export async function listSavedJobIds(userId) {
  if (!userId) return [];
  const rows = await query('SELECT job_id FROM public.saved_jobs WHERE user_id = $1', [String(userId)]);
  return rows.map((row) => row.job_id);
}
export async function addSavedJob(userId, jobId) {
  if (!userId) return;
  await query('INSERT INTO public.saved_jobs (user_id, job_id) VALUES ($1, $2) ON CONFLICT (user_id, job_id) DO NOTHING', [String(userId), jobId]);
}
export async function removeSavedJob(userId, jobId) {
  if (!userId) return;
  await query('DELETE FROM public.saved_jobs WHERE user_id = $1 AND job_id = $2', [String(userId), jobId]);
}
