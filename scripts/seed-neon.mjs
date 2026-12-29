import { readFile } from 'node:fs/promises';
import { neon } from '@neondatabase/serverless';

const databaseUrl = process.env.DATABASE_URL;
if (!databaseUrl) {
  console.error('Set DATABASE_URL to your Neon PostgreSQL connection string before seeding.');
  process.exit(1);
}

const sql = neon(databaseUrl);
const jobs = JSON.parse(await readFile(new URL('../database/jobs.json', import.meta.url), 'utf8'));

for (const job of jobs) {
  await sql.query(
    `INSERT INTO public.jobs
      (id, title, company, company_initials, category, location, workplace, employment_type,
       salary_min, salary_max, currency, description, requirements, tags, posted_at, featured, is_demo)
     VALUES ($1,$2,$3,$4,$5,$6,$7,$8,$9,$10,$11,$12,$13::jsonb,$14::jsonb,$15,$16,$17)
     ON CONFLICT (id) DO UPDATE SET
       title=EXCLUDED.title, company=EXCLUDED.company, company_initials=EXCLUDED.company_initials,
       category=EXCLUDED.category, location=EXCLUDED.location, workplace=EXCLUDED.workplace,
       employment_type=EXCLUDED.employment_type, salary_min=EXCLUDED.salary_min,
       salary_max=EXCLUDED.salary_max, currency=EXCLUDED.currency, description=EXCLUDED.description,
       requirements=EXCLUDED.requirements, tags=EXCLUDED.tags, posted_at=EXCLUDED.posted_at,
       featured=EXCLUDED.featured, is_demo=EXCLUDED.is_demo`,
    [job.id, job.title, job.company, job.company_initials, job.category, job.location, job.workplace,
      job.employment_type, job.salary_min, job.salary_max, job.currency, job.description,
      JSON.stringify(job.requirements || []), JSON.stringify(job.tags || []), job.posted_at,
      Boolean(job.featured), Boolean(job.is_demo)],
  );
}

console.log(`Seeded/updated ${jobs.length} clearly marked sample jobs in Neon.`);
