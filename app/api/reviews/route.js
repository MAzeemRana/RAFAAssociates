import { query } from '../../../lib/neon-db';
import { ensureWorkspace } from '../../../lib/data/workspace';
export async function GET() {
  try {
    await ensureWorkspace();
    return Response.json(
      await query(
        "SELECT item AS company,value->>'text' AS review,value->>'rating' AS rating FROM public.career_items WHERE section='review' AND value->>'published'='true' ORDER BY updated_at DESC",
      ),
    );
  } catch {
    return Response.json([], { status: 503 });
  }
}
