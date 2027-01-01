import {getNeonSql} from '../../../lib/neon-db';
export const dynamic='force-dynamic';
export async function GET(){
  try{
    const sql=getNeonSql();
    return Response.json(await sql`SELECT id,title,kind,employer,place,profession,apply_url,deadline::text AS closes FROM opportunity_ingest.candidates
      WHERE review_status='approved' AND deadline >= (now() AT TIME ZONE 'Asia/Karachi')::date AND apply_url LIKE 'https://%' ORDER BY published DESC`);
  }catch{return Response.json([],{status:503})}
}
