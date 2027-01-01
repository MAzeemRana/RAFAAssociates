import { query } from '../neon-db';
function normalize(row) {
  if (!row) return null;
  return { ...row, requirements: Array.isArray(row.requirements) ? row.requirements : [], tags: Array.isArray(row.tags) ? row.tags : [], featured: Boolean(row.featured), is_demo: Boolean(row.is_demo) };
}
const clampLimit = (limit) => Math.min(Math.max(Number(limit) || 100, 1), 200);
export async function listJobs({ q = '', location = '', category = '', workplace = '', offset = 0, limit = 100 } = {}) {
  const rows = await query(`SELECT * FROM public.jobs
    WHERE is_demo = FALSE
      AND ($1 = '' OR title ILIKE '%' || $1 || '%' OR company ILIKE '%' || $1 || '%' OR tags::text ILIKE '%' || $1 || '%')
      AND ($2 = '' OR location ILIKE '%' || $2 || '%' OR workplace ILIKE '%' || $2 || '%')
      AND ($3 = '' OR category = $3)
      AND ($4 = '' OR workplace = $4)
    ORDER BY featured DESC, posted_at DESC, id LIMIT $5 OFFSET $6`, [q, location, category, workplace, clampLimit(limit),Math.max(0,parseInt(offset,10)||0)]);
  return rows.map(normalize);
}
export async function getJob(id) {
  const rows = await query('SELECT * FROM public.jobs WHERE id = $1 AND is_demo = FALSE LIMIT 1', [id]);
  return normalize(rows[0] || null);
}
