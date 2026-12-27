import { hasSupabase } from '../config';
import { getSupabaseServer } from '../supabase/server';

function parseJson(value, fallback) {
  if (Array.isArray(value)) return value;
  try {
    return JSON.parse(value || '') ?? fallback;
  } catch {
    return fallback;
  }
}

function normalizeJob(row) {
  if (!row) return null;
  return {
    ...row,
    requirements: parseJson(row.requirements, []),
    tags: parseJson(row.tags, []),
    featured: Boolean(row.featured),
    is_demo: Boolean(row.is_demo),
  };
}

export async function adminStats() {
  if (hasSupabase()) {
    const supabase = await getSupabaseServer();
    const count = async (table, apply) => {
      let query = supabase.from(table).select('*', { count: 'exact', head: true });
      if (apply) query = apply(query);
      const { count: n } = await query;
      return n || 0;
    };
    const weekAgo = new Date(Date.now() - 7 * 864e5).toISOString();
    return {
      jobs: await count('jobs'),
      categories: await count('categories'),
      applications: await count('applications'),
      applicationsThisWeek: await count('applications', (q) => q.gte('created_at', weekAgo)),
      messages: await count('contact_messages'),
      saved: await count('saved_jobs'),
    };
  }
  const { default: db } = await import('../db');
  return {
    jobs: db.prepare('SELECT COUNT(*) c FROM jobs').get().c,
    categories: db.prepare('SELECT COUNT(*) c FROM categories').get().c,
    applications: db.prepare('SELECT COUNT(*) c FROM applications').get().c,
    applicationsThisWeek: db.prepare("SELECT COUNT(*) c FROM applications WHERE created_at >= datetime('now', '-7 days')").get().c,
    messages: db.prepare('SELECT COUNT(*) c FROM contact_messages').get().c,
    saved: db.prepare('SELECT COUNT(*) c FROM saved_jobs').get().c,
  };
}

export async function listApplications({ limit = 100 } = {}) {
  if (hasSupabase()) {
    const supabase = await getSupabaseServer();
    const { data, error } = await supabase
      .from('applications')
      .select('*, jobs ( title, company )')
      .order('created_at', { ascending: false })
      .limit(limit);
    if (error) throw error;
    return (data || []).map((row) => ({
      ...row,
      job_title: row.jobs?.title,
      job_company: row.jobs?.company,
    }));
  }
  const { default: db } = await import('../db');
  return db.prepare(`SELECT a.*, j.title AS job_title, j.company AS job_company
    FROM applications a LEFT JOIN jobs j ON j.id = a.job_id
    ORDER BY a.created_at DESC LIMIT ?`).all(limit);
}

export async function listMessages({ limit = 100 } = {}) {
  if (hasSupabase()) {
    const supabase = await getSupabaseServer();
    const { data, error } = await supabase.from('contact_messages').select('*').order('created_at', { ascending: false }).limit(limit);
    if (error) throw error;
    return data || [];
  }
  const { default: db } = await import('../db');
  return db.prepare('SELECT * FROM contact_messages ORDER BY created_at DESC LIMIT ?').all(limit);
}

export async function listAllJobs() {
  if (hasSupabase()) {
    const supabase = await getSupabaseServer();
    const { data, error } = await supabase.from('jobs').select('*').order('posted_at', { ascending: false });
    if (error) throw error;
    return (data || []).map(normalizeJob);
  }
  const { default: db } = await import('../db');
  return db.prepare('SELECT * FROM jobs ORDER BY posted_at DESC').all().map(normalizeJob);
}

export async function getAdminJob(id) {
  if (hasSupabase()) {
    const supabase = await getSupabaseServer();
    const { data, error } = await supabase.from('jobs').select('*').eq('id', id).maybeSingle();
    if (error) throw error;
    return normalizeJob(data);
  }
  const { default: db } = await import('../db');
  return normalizeJob(db.prepare('SELECT * FROM jobs WHERE id = ?').get(id));
}

// node:sqlite refuses booleans, so the SQLite path stores 0/1.
const sqliteRow = (job) => ({ ...job, featured: job.featured ? 1 : 0, is_demo: job.is_demo ? 1 : 0 });

export async function createJob(job) {
  if (hasSupabase()) {
    const supabase = await getSupabaseServer();
    const { error } = await supabase.from('jobs').insert(job);
    if (error) throw error;
    return;
  }
  const { default: db } = await import('../db');
  db.prepare(`INSERT INTO jobs
    (id, title, company, company_initials, category, location, workplace, employment_type,
     salary_min, salary_max, currency, description, requirements, tags, posted_at, featured, is_demo)
    VALUES (@id, @title, @company, @company_initials, @category, @location, @workplace, @employment_type,
     @salary_min, @salary_max, @currency, @description, @requirements, @tags, @posted_at, @featured, @is_demo)`).run(sqliteRow(job));
}

export async function updateJob(id, job) {
  if (hasSupabase()) {
    const supabase = await getSupabaseServer();
    const { error } = await supabase.from('jobs').update(job).eq('id', id);
    if (error) throw error;
    return;
  }
  const { default: db } = await import('../db');
  db.prepare(`UPDATE jobs SET
    title = @title, company = @company, company_initials = @company_initials, category = @category,
    location = @location, workplace = @workplace, employment_type = @employment_type,
    salary_min = @salary_min, salary_max = @salary_max, currency = @currency, description = @description,
    requirements = @requirements, tags = @tags, posted_at = @posted_at, featured = @featured, is_demo = @is_demo
    WHERE id = @id`).run({ ...sqliteRow(job), id });
}

export async function deleteJob(id) {
  if (hasSupabase()) {
    const supabase = await getSupabaseServer();
    const { error } = await supabase.from('jobs').delete().eq('id', id);
    if (error) throw error;
    return;
  }
  const { default: db } = await import('../db');
  db.prepare('DELETE FROM jobs WHERE id = ?').run(id);
}

export async function deleteApplication(id) {
  if (hasSupabase()) {
    const supabase = await getSupabaseServer();
    const { error } = await supabase.from('applications').delete().eq('id', id);
    if (error) throw error;
    return;
  }
  const { default: db } = await import('../db');
  db.prepare('DELETE FROM applications WHERE id = ?').run(id);
}

export async function deleteMessage(id) {
  if (hasSupabase()) {
    const supabase = await getSupabaseServer();
    const { error } = await supabase.from('contact_messages').delete().eq('id', id);
    if (error) throw error;
    return;
  }
  const { default: db } = await import('../db');
  db.prepare('DELETE FROM contact_messages WHERE id = ?').run(id);
}
