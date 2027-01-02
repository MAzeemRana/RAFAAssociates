import { getNeonSql } from '../../../lib/neon-db';
export const dynamic = 'force-dynamic';
export async function GET() {
  try {
    const sql = getNeonSql();
    return Response.json(
      await sql`SELECT id::text AS id,title,kind,employer,place,profession,apply_url,deadline::text AS closes,
 rolling_until IS NOT NULL AND coalesce(evidence->>'open_without_deadline','false') <> 'true' AS rolling,published,
 to_jsonb(c)->>'summary' AS description,to_jsonb(c)->>'eligibility' AS eligibility,
 to_jsonb(c)->>'work_mode' AS workplace FROM opportunity_ingest.candidates c
      WHERE review_status='approved' AND (deadline IS NULL OR deadline >= (now() AT TIME ZONE 'Asia/Karachi')::date) AND (rolling_until IS NULL OR rolling_until>now()) AND apply_url LIKE 'https://%' ORDER BY published DESC`,
    );
  } catch {
    return Response.json([], { status: 503 });
  }
}
