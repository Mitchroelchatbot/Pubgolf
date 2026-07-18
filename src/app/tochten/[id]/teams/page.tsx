import { createAdminClient } from "@/lib/supabase/admin";
import type { Speler, Team } from "@/lib/types";
import TeamsBeheer from "./TeamsBeheer";

export const dynamic = "force-dynamic";

export default async function TeamsPagina({
  params,
}: {
  params: Promise<{ id: string }>;
}) {
  const { id } = await params;
  const supabase = createAdminClient();
  const { data: teams } = await supabase
    .from("teams")
    .select("*")
    .eq("tocht_id", id)
    .order("aangemaakt_op");
  const teamIds = (teams ?? []).map((t) => t.id);
  const { data: spelers } = teamIds.length
    ? await supabase.from("spelers").select("*").in("team_id", teamIds)
    : { data: [] as Speler[] };

  const basisUrl = process.env.NEXT_PUBLIC_APP_URL ?? "";

  return (
    <TeamsBeheer
      tochtId={id}
      teams={(teams ?? []) as Team[]}
      spelers={(spelers ?? []) as Speler[]}
      basisUrl={basisUrl}
    />
  );
}
