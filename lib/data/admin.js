import { query } from '../neon-db';
function parseJson(value, fallback = []) {
  if (Array.isArray(value)) return value;
  if (value && typeof value === 'object') return value;
  try { return JSON.parse(value || '') ?? fallback; } catch { return fallback; }
}
function normalizeJob(row) {
  if (!row) return null;
  return { ...row, requirements: parseJson(row.requirements), tags: parseJson(row.tags), featured: Boolean(row.featured), is_demo: Boolean(row.is_demo) };
}
export async function adminStats() {
  const rows = await query(`SELECT
    (SELECT COUNT(*)::int FROM public.jobs) AS jobs,
    (SELECT COUNT(*)::int FROM public.categories) AS categories,
    (SELECT COUNT(*)::int FROM public.applications) AS applications,
    (SELECT COUNT(*)::int FROM public.applications WHERE created_at >= NOW() - INTERVAL '7 days') AS "applicationsThisWeek",
    (SELECT COUNT(*)::int FROM public.contact_messages) AS messages,
    (SELECT COUNT(*)::int FROM public.saved_jobs) AS saved`);
  return rows[0];
}
export async function listApplications({ limit = 100 } = {}) {
  return query('SELECT a.*, j.title AS job_title, j.company AS job_company FROM public.applications a LEFT JOIN public.jobs j ON j.id = a.job_id ORDER BY a.created_at DESC LIMIT $1', [Math.min(Number(limit) || 100, 200)]);
}
export async function listMessages({ limit = 100 } = {}) {
  return query('SELECT * FROM public.contact_messages ORDER BY created_at DESC LIMIT $1', [Math.min(Number(limit) || 100, 200)]);
}
export async function listAllJobs() {
  return (await query('SELECT * FROM public.jobs ORDER BY posted_at DESC')).map(normalizeJob);
}
export async function getAdminJob(id) {
  const rows = await query('SELECT * FROM public.jobs WHERE id = $1 LIMIT 1', [id]);
  return normalizeJob(rows[0] || null);
}
const jobValues = (job) => [job.id, job.title, job.company, job.company_initials || '', job.category, job.location, job.workplace, job.employment_type, job.salary_min, job.salary_max, job.currency, job.description, JSON.stringify(job.requirements || []), JSON.stringify(job.tags || []), job.posted_at, Boolean(job.featured), Boolean(job.is_demo), job.apply_url || null];
// Existing installations may not have applied the additive column yet.
async function ensureApplicationUrl() {
  const [column] = await query(`SELECT 1 FROM information_schema.columns
    WHERE table_schema='public' AND table_name='jobs' AND column_name='apply_url'`);
  if (!column) await query('ALTER TABLE public.jobs ADD COLUMN IF NOT EXISTS apply_url text');
}
export async function createJob(job) {
  await ensureApplicationUrl();
  await query(`INSERT INTO public.jobs (id,title,company,company_initials,category,location,workplace,employment_type,salary_min,salary_max,currency,description,requirements,tags,posted_at,featured,is_demo,apply_url)
  VALUES ($1,$2,$3,$4,$5,$6,$7,$8,$9,$10,$11,$12,$13::jsonb,$14::jsonb,$15,$16,$17,$18)`, jobValues(job));
}
export async function updateJob(id, job) {
  await ensureApplicationUrl();
  const values = jobValues({ ...job, id });
  await query(`UPDATE public.jobs SET title=$2,company=$3,company_initials=$4,category=$5,location=$6,workplace=$7,employment_type=$8,salary_min=$9,salary_max=$10,currency=$11,description=$12,requirements=$13::jsonb,tags=$14::jsonb,posted_at=$15,featured=$16,is_demo=$17,apply_url=$18 WHERE id=$1`, values);
}
export async function deleteJob(id) { await query('DELETE FROM public.jobs WHERE id=$1', [id]); }
export async function deleteApplication(id) { await query('DELETE FROM public.applications WHERE id=$1', [id]); }
export async function deleteMessage(id) { await query('DELETE FROM public.contact_messages WHERE id=$1', [id]); }
