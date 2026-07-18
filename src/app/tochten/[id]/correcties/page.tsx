import { createAdminClient } from "@/lib/supabase/admin";
import { laadStandData } from "@/lib/server/data";
import CorrectieScherm from "./CorrectieScherm";

export const dynamic = "force-dynamic";

export interface CorrectieLogItem {
  id: string;
  team_naam: string;
  kroegnaam: string;
  speler_naam: string | null;
  oude_slagen: number | null;
  nieuwe_slagen: number | null;
  toelichting: string;
  aangemaakt_op: string;
}

export default async function CorrectiesPagina({
  params,
}: {
  params: Promise<{ id: string }>;
}) {
  const { id } = await params;
  const data = await laadStandData(id);
  if (!data) return null;

  const supabase = createAdminClient();
  const teamIds = data.teams.map((t) => t.id);
  const { data: logRijen } = teamIds.length
    ? await supabase
        .from("correcties")
        .select("*")
        .in("team_id", teamIds)
        .order("aangemaakt_op", { ascending: false })
        .limit(100)
    : { data: [] };

  const teamNaam = new Map(data.teams.map((t) => [t.id, t.naam]));
  const holeNaam = new Map(data.holes.map((h) => [h.id, h.kroegnaam]));
  const spelerNaam = new Map(data.spelers.map((s) => [s.id, s.naam]));

  const log: CorrectieLogItem[] = (logRijen ?? []).map((rij) => ({
    id: rij.id,
    team_naam: teamNaam.get(rij.team_id) ?? "?",
    kroegnaam: holeNaam.get(rij.hole_id) ?? "?",
    speler_naam: rij.speler_id ? spelerNaam.get(rij.speler_id) ?? "?" : null,
    oude_slagen: rij.oude_slagen,
    nieuwe_slagen: rij.nieuwe_slagen,
    toelichting: rij.toelichting,
    aangemaakt_op: rij.aangemaakt_op,
  }));

  return (
    <CorrectieScherm
      tochtId={id}
      teams={data.teams}
      holes={data.holes}
      spelers={data.spelers}
      scores={data.scores}
      afrondingen={data.afrondingen}
      log={log}
    />
  );
}
