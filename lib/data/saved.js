import { ensureWorkspace, putItem } from './workspace';
import { query } from '../neon-db';
export async function listSavedJobIds(userId) {
  if (!userId) return [];
  const rows = await query(
    `SELECT saved.job_id FROM public.saved_jobs AS saved
    JOIN public.jobs AS job ON job.id = saved.job_id
    WHERE saved.user_id = $1 AND job.is_demo = FALSE`,
    [String(userId)],
  );
  await ensureWorkspace();
  const external = await query(
    "SELECT item FROM public.career_items WHERE user_id=$1 AND section='bookmark'",
    [userId],
  );
  return [...rows.map((row) => row.job_id), ...external.map((row) => row.item)];
}
export async function addSavedJob(userId, jobId) {
  if (!userId) return;
  if (/^ext:\d+$/.test(jobId)) {
    const [live] = await query(
      "SELECT id FROM opportunity_ingest.candidates WHERE id=$1 AND review_status='approved' AND (deadline IS NULL OR deadline >= (now() AT TIME ZONE 'Asia/Karachi')::date)",
      [jobId.slice(4)],
    );
    if (!live) throw Error('Listing unavailable');
    return putItem(userId, 'bookmark', jobId, true);
  }
  await query(
    `INSERT INTO public.saved_jobs (user_id, job_id)
    SELECT $1, id FROM public.jobs WHERE id = $2 AND is_demo = FALSE
    ON CONFLICT (user_id, job_id) DO NOTHING`,
    [String(userId), jobId],
  );
}
export async function removeSavedJob(userId, jobId) {
  if (!userId) return;
  if (jobId.startsWith('ext:')) return putItem(userId, 'bookmark', jobId, null);
  await query('DELETE FROM public.saved_jobs WHERE user_id = $1 AND job_id = $2', [
    String(userId),
    jobId,
  ]);
}
