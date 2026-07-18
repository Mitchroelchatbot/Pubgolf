import { createAdminClient } from "@/lib/supabase/admin";
import type { Hole } from "@/lib/types";
import HolesEditor from "./HolesEditor";

export const dynamic = "force-dynamic";

export default async function HolesPagina({
  params,
}: {
  params: Promise<{ id: string }>;
}) {
  const { id } = await params;
  const supabase = createAdminClient();
  const { data: holes } = await supabase
    .from("holes")
    .select("*")
    .eq("tocht_id", id)
    .order("volgorde");

  return <HolesEditor tochtId={id} initieleHoles={(holes ?? []) as Hole[]} />;
}
