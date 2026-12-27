import { createClient } from '@supabase/supabase-js';
import { SUPABASE_URL, hasSupabase } from '../config';

// Service role bypasses RLS. Server-only: importing this from a Client Component
// would ship the key to the browser, so never do that.
export const SUPABASE_SERVICE_ROLE_KEY = process.env.SUPABASE_SERVICE_ROLE_KEY || '';

export async function getSupabaseAdmin() {
  if (!hasSupabase() || !SUPABASE_SERVICE_ROLE_KEY) return null;
  return createClient(SUPABASE_URL, SUPABASE_SERVICE_ROLE_KEY, {
    auth: { autoRefreshToken: false, persistSession: false },
  });
}
