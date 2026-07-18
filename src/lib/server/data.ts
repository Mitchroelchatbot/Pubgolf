import { createAdminClient } from "@/lib/supabase/admin";
import { berekenRanglijst } from "@/lib/scoring";
import type { Foto, Hole, HoleAfronding, Score, Speler, Team, Tocht } from "@/lib/types";

export interface StandData {
  tocht: Tocht;
  holes: Hole[];
  teams: Team[];
  spelers: Speler[];
  scores: Score[];
  afrondingen: HoleAfronding[];
  fotos: Foto[];
}

/** Laadt alle data van een tocht die nodig is voor stand, dashboard en export. */
export async function laadStandData(tochtId: string): Promise<StandData | null> {
  const supabase = createAdminClient();
  const { data: tocht } = await supabase
    .from("tochten")
    .select("*")
    .eq("id", tochtId)
    .single();
  if (!tocht) return null;

  const [holesRes, teamsRes] = await Promise.all([
    supabase.from("holes").select("*").eq("tocht_id", tochtId).order("volgorde"),
    supabase.from("teams").select("*").eq("tocht_id", tochtId).order("aangemaakt_op"),
  ]);
  const holes = (holesRes.data ?? []) as Hole[];
  const teams = (teamsRes.data ?? []) as Team[];
  const teamIds = teams.map((t) => t.id);
  const holeIds = holes.map((h) => h.id);

  let spelers: Speler[] = [];
  let scores: Score[] = [];
  let afrondingen: HoleAfronding[] = [];
  let fotos: Foto[] = [];
  if (teamIds.length > 0) {
    const [spelersRes, afrondingenRes, fotosRes] = await Promise.all([
      supabase.from("spelers").select("*").in("team_id", teamIds),
      supabase.from("hole_afrondingen").select("*").in("team_id", teamIds),
      supabase
        .from("fotos")
        .select("*")
        .in("team_id", teamIds)
        .order("geupload_op", { ascending: false }),
    ]);
    spelers = (spelersRes.data ?? []) as Speler[];
    afrondingen = (afrondingenRes.data ?? []) as HoleAfronding[];
    fotos = (fotosRes.data ?? []) as Foto[];
    const spelerIds = spelers.map((s) => s.id);
    if (spelerIds.length > 0 && holeIds.length > 0) {
      const { data } = await supabase
        .from("scores")
        .select("*")
        .in("speler_id", spelerIds)
        .in("hole_id", holeIds);
      scores = (data ?? []) as Score[];
    }
  }

  return { tocht: tocht as Tocht, holes, teams, spelers, scores, afrondingen, fotos };
}

export function standVanData(data: StandData) {
  return berekenRanglijst({
    holes: data.holes,
    teams: data.teams,
    spelers: data.spelers,
    scores: data.scores,
    afrondingen: data.afrondingen,
    fotos: data.fotos,
  });
}

/** Laadt de volledige teamstate voor de scorekeeper op basis van het geheime token. */
export async function laadTeamViaToken(token: string) {
  const supabase = createAdminClient();
  const { data: team } = await supabase
    .from("teams")
    .select("*")
    .eq("token", token)
    .single();
  if (!team) return null;
  const data = await laadStandData((team as Team).tocht_id);
  if (!data) return null;
  return { team: team as Team, data };
}

/** Signed URL voor een foto in de privé-bucket (1 uur geldig). */
export async function signedFotoUrl(storagePad: string): Promise<string | null> {
  const supabase = createAdminClient();
  const { data } = await supabase.storage.from("fotos").createSignedUrl(storagePad, 3600);
  return data?.signedUrl ?? null;
}
