import { createClient } from "@supabase/supabase-js";

/**
 * Service-role client, alleen voor server-side gebruik (route handlers,
 * server components, server actions). Omzeilt RLS; autorisatie gebeurt in
 * de applicatiecode.
 */
export function createAdminClient() {
  return createClient(
    process.env.NEXT_PUBLIC_SUPABASE_URL!,
    process.env.SUPABASE_SERVICE_ROLE_KEY!,
    { auth: { persistSession: false, autoRefreshToken: false } }
  );
}
