import { NextResponse } from 'next/server';
import { currentUser } from './session';

// Every admin route calls this first. The proxy only refreshes cookies; it does
// not authorize, so the check has to live next to the data access.
export async function requireAdmin() {
  const user = await currentUser();
  if (!user) return { response: NextResponse.json({ error: 'Sign in to continue.' }, { status: 401 }) };
  if (user.role === null) return { response: NextResponse.json({ error: 'Administrator permissions could not be checked. Try again shortly.' }, { status: 503 }) };
  if (user.role !== 'admin') return { response: NextResponse.json({ error: 'That area is for administrators.' }, { status: 403 }) };
  return { user };
}

const SLUG = /^[a-z0-9]+(?:-[a-z0-9]+)*$/;

export function validateJob(body) {
  const errors = [];
  const text = (value, max = 200) => String(value ?? '').trim().slice(0, max);

  const job = {
    id: text(body?.id, 60).toLowerCase(),
    title: text(body?.title, 120),
    company: text(body?.company, 120),
    category: text(body?.category, 60),
    location: text(body?.location, 120),
    workplace: text(body?.workplace, 20),
    employment_type: text(body?.employment_type, 40) || 'Full-time',
    currency: text(body?.currency, 3).toUpperCase() || 'USD',
    description: text(body?.description, 4000),
    posted_at: text(body?.posted_at, 10),
    apply_url: null,
    salary_min: body?.salary_min === '' || body?.salary_min == null ? null : Number(body.salary_min),
    salary_max: body?.salary_max === '' || body?.salary_max == null ? null : Number(body.salary_max),
    featured: body?.featured === true || body?.featured === 'true' || body?.featured === 'on',
    is_demo: body?.is_demo === true || body?.is_demo === 'true' || body?.is_demo === 'on',
  };

  const applyUrl = body?.apply_url == null ? '' : body.apply_url;
  if (applyUrl !== '') {
    const url = typeof applyUrl === 'string' && applyUrl.length <= 2048 ? URL.parse(applyUrl.trim()) : null;
    if (url?.protocol !== 'https:' || url.username || url.password || !url.hostname.includes('.') || url.href.length > 2048) {
      errors.push('Enter a valid HTTPS application link or leave it blank.');
    } else {
      job.apply_url = url.href;
    }
  }

  if (!SLUG.test(job.id)) errors.push('Job id must be lowercase letters, numbers, and dashes.');
  if (job.title.length < 3) errors.push('Give the role a title.');
  if (job.company.length < 2) errors.push('Add the company name.');
  if (!job.category) errors.push('Pick a category.');
  if (!job.location) errors.push('Add a location.');
  if (!['Remote', 'Hybrid', 'On-site'].includes(job.workplace)) errors.push('Work style must be Remote, Hybrid, or On-site.');
  if (job.description.length < 20) errors.push('The description needs at least 20 characters.');
  if (!/^\d{4}-\d{2}-\d{2}$/.test(job.posted_at)) errors.push('Posted date must look like 2026-12-18.');
  if (job.salary_min != null && Number.isNaN(job.salary_min)) errors.push('Minimum salary must be a number.');
  if (job.salary_max != null && Number.isNaN(job.salary_max)) errors.push('Maximum salary must be a number.');
  if (job.salary_min != null && job.salary_max != null && job.salary_min > job.salary_max) {
    errors.push('Minimum salary cannot be higher than the maximum.');
  }

  const requirements = toStringList(body?.requirements);
  // The editor sends tags comma-separated, so split on both separators there.
  const tags = toStringList(body?.tags, true);
  if (!requirements.length) errors.push('List at least one requirement.');
  if (!tags.length) errors.push('Add at least one tag.');
  // Keep arrays as arrays; the Neon data layer serializes them for JSONB.
  job.requirements = requirements;
  job.tags = tags;

  job.company_initials = job.company
    .split(/\s+/)
    .filter(Boolean)
    .slice(0, 2)
    .map((word) => word[0])
    .join('')
    .toUpperCase() || 'C';

  return { job, errors };
}

export function validateCategoryName(value, { max = 60 } = {}) {
  const name = String(value ?? '').trim().replace(/\s+/g, ' ');
  if (name.length < 2) return { error: 'Give the category a name of at least 2 characters.' };
  if (name.length > max) return { error: `Keep the category name under ${max} characters.` };
  if (!/^[\w&/'+.\- ]+$/.test(name)) return { error: 'Category names can use letters, numbers, spaces, and & / \' + . -' };
  return { name };
}

function toStringList(value, splitCommas = false) {
  const list = Array.isArray(value) ? value : String(value ?? '').split(splitCommas ? /[\n,]/ : '\n');
  return list.map((item) => String(item).trim()).filter(Boolean).slice(0, 20);
}

