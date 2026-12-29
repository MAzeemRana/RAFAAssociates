import { readFile } from 'node:fs/promises';
import { resolve } from 'node:path';
import { neon } from '@neondatabase/serverless';

const connectionString = process.env.DATABASE_URL;
if (!connectionString) {
  console.error('DATABASE_URL is missing. Set it in your environment before running this script.');
  process.exit(1);
}

const sql = neon(connectionString);
const jobs = JSON.parse(await readFile(resolve('database/jobs.json'), 'utf8'));

for (const job of jobs) {
  await sql.query(
    `INSERT INTO public.jobs
      (id, title, company, company_initials, category, location, workplace, employment_type,
       salary_min, salary_max, currency, description, requirements, tags, posted_at, featured, is_demo)
     VALUES ($1,$2,$3,$4,$5,$6,$7,$8,$9,$10,$11,$12,$13::jsonb,$14::jsonb,$15,$16,$17)
     ON CONFLICT (id) DO NOTHING`,
    [
      job.id, job.title, job.company, job.company_initials, job.category, job.location,
      job.workplace, job.employment_type, job.salary_min, job.salary_max, job.currency,
      job.description, JSON.stringify(job.requirements || []), JSON.stringify(job.tags || []),
      job.posted_at, Boolean(job.featured), Boolean(job.is_demo),
    ],
  );
}

console.log(`Seed complete. Processed ${jobs.length} sample job listings. Existing job IDs were left unchanged.`);
