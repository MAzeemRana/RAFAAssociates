import { neon } from '@neondatabase/serverless';
let client;
export function getNeonSql() {
  const url = process.env.DATABASE_URL;
  if (!url) throw new Error('DATABASE_URL is required. Add your Neon PostgreSQL connection string to the deployment environment.');
  if (!client) client = neon(url);
  return client;
}
export async function query(text, params = []) {
  return getNeonSql().query(text, params);
}
