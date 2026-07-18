import { createAdminClient } from "@/lib/supabase/admin";
import { getOrganisator } from "@/lib/supabase/server";
import type { Tocht } from "@/lib/types";

/**
 * Controleert dat er een organisator is ingelogd en dat de tocht van hen is.
 * Geeft { user, tocht } terug of null (niet ingelogd / niet de eigenaar).
 */
export async function eisEigenTocht(tochtId: string) {
  const user = await getOrganisator();
  if (!user) return null;
  const supabase = createAdminClient();
  const { data: tocht } = await supabase
    .from("tochten")
    .select("*")
    .eq("id", tochtId)
    .eq("organisator_id", user.id)
    .single();
  if (!tocht) return null;
  return { user, tocht: tocht as Tocht };
}
