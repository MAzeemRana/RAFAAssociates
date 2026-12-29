import { query } from '../neon-db';
export async function submitApplication({ jobId, userId, fullName, email, coverNote }) {
  const rows = await query('INSERT INTO public.applications (job_id, user_id, full_name, email, cover_note) VALUES ($1, $2, $3, $4, $5) RETURNING id', [jobId, userId ? String(userId) : null, fullName, email, coverNote]);
  return rows[0]?.id;
}
export async function submitContactMessage({ fullName, email, phone, subject, message }) {
  await query('INSERT INTO public.contact_messages (full_name, email, phone, subject, message) VALUES ($1, $2, $3, $4, $5)', [fullName, email, phone, subject, message]);
}
