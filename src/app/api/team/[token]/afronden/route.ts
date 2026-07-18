import { NextResponse } from "next/server";
import { createAdminClient } from "@/lib/supabase/admin";
import { laadTeamViaToken } from "@/lib/server/data";

export const dynamic = "force-dynamic";

interface AfrondenBody {
  hole_id: string;
  opdracht_voltooid?: boolean;
  scores?: { speler_id: string; slagen: number }[];
}

/**
 * "Hole afronden": definitieve scores schrijven en de hole vastzetten.
 * Daarna kan alleen de organisator nog corrigeren. Idempotent: een tweede
 * afronding (bijv. offline-replay) wordt genegeerd.
 */
export async function POST(
  request: Request,
  { params }: { params: Promise<{ token: string }> }
) {
  const { token } = await params;
  const resultaat = await laadTeamViaToken(token);
  if (!resultaat) return NextResponse.json({ error: "Onbekend team" }, { status: 404 });
  const { team, data } = resultaat;

  const body = (await request.json()) as AfrondenBody;
  const hole = data.holes.find((h) => h.id === body.hole_id);
  if (!hole) return NextResponse.json({ error: "Onbekende hole" }, { status: 404 });

  const alAfgerond = data.afrondingen.some(
    (a) => a.team_id === team.id && a.hole_id === hole.id
  );
  if (alAfgerond) {
    return NextResponse.json({ ok: true, al_afgerond: true });
  }

  const eigenSpelerIds = new Set(
    data.spelers.filter((s) => s.team_id === team.id).map((s) => s.id)
  );
  const supabase = createAdminClient();

  // Definitieve scores meesturen bij afronden voorkomt dat een verloren
  // score-sync tot een afronding zonder scores leidt.
  for (const score of body.scores ?? []) {
    if (!eigenSpelerIds.has(score.speler_id)) continue;
    if (typeof score.slagen !== "number" || score.slagen < 0 || score.slagen > 9) continue;
    await supabase.from("scores").upsert(
      {
        speler_id: score.speler_id,
        hole_id: hole.id,
        slagen: score.slagen,
        status: "afgerond",
        bijgewerkt_op: new Date().toISOString(),
      },
      { onConflict: "speler_id,hole_id" }
    );
  }

  const { error } = await supabase.from("hole_afrondingen").insert({
    team_id: team.id,
    hole_id: hole.id,
    opdracht_voltooid: Boolean(body.opdracht_voltooid),
  });
  if (error && !error.message.includes("duplicate")) {
    return NextResponse.json({ error: "Afronden mislukt" }, { status: 500 });
  }

  // Zet resterende open scores van deze hole ook op afgerond.
  if (eigenSpelerIds.size > 0) {
    await supabase
      .from("scores")
      .update({ status: "afgerond" })
      .eq("hole_id", hole.id)
      .in("speler_id", Array.from(eigenSpelerIds));
  }

  return NextResponse.json({ ok: true });
}
