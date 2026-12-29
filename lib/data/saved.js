import { query } from '../neon-db';
export async function listSavedJobIds(userId) {
  if (!userId) return [];
  const rows = await query(`SELECT saved.job_id FROM public.saved_jobs AS saved
    JOIN public.jobs AS job ON job.id = saved.job_id
    WHERE saved.user_id = $1 AND job.is_demo = FALSE`, [String(userId)]);
  return rows.map((row) => row.job_id);
}
export async function addSavedJob(userId, jobId) {
  if (!userId) return;
  await query(`INSERT INTO public.saved_jobs (user_id, job_id)
    SELECT $1, id FROM public.jobs WHERE id = $2 AND is_demo = FALSE
    ON CONFLICT (user_id, job_id) DO NOTHING`, [String(userId), jobId]);
}
export async function removeSavedJob(userId, jobId) {
  if (!userId) return;
  await query('DELETE FROM public.saved_jobs WHERE user_id = $1 AND job_id = $2', [String(userId), jobId]);
}
