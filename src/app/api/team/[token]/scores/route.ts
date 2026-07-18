import { NextResponse } from "next/server";
import { createAdminClient } from "@/lib/supabase/admin";
import { laadTeamViaToken } from "@/lib/server/data";

export const dynamic = "force-dynamic";

interface ScoreUpdate {
  hole_id: string;
  speler_id: string;
  slagen: number;
}

/**
 * Batch-sync van scores vanuit de offline-buffer van de scorekeeper.
 * Laatste schrijfactie wint binnen een open hole; afgeronde holes accepteren
 * geen updates meer (die komen terug in `geweigerd`).
 */
export async function POST(
  request: Request,
  { params }: { params: Promise<{ token: string }> }
) {
  const { token } = await params;
  const resultaat = await laadTeamViaToken(token);
  if (!resultaat) return NextResponse.json({ error: "Onbekend team" }, { status: 404 });
  const { team, data } = resultaat;

  const body = (await request.json()) as { updates?: ScoreUpdate[] };
  const updates = body.updates ?? [];

  const eigenSpelerIds = new Set(
    data.spelers.filter((s) => s.team_id === team.id).map((s) => s.id)
  );
  const holeIds = new Set(data.holes.map((h) => h.id));
  const afgerondeHoleIds = new Set(
    data.afrondingen.filter((a) => a.team_id === team.id).map((a) => a.hole_id)
  );

  const supabase = createAdminClient();
  const geweigerd: ScoreUpdate[] = [];

  for (const update of updates) {
    if (
      !eigenSpelerIds.has(update.speler_id) ||
      !holeIds.has(update.hole_id) ||
      typeof update.slagen !== "number" ||
      update.slagen < 0 ||
      update.slagen > 9
    ) {
      geweigerd.push(update);
      continue;
    }
    if (afgerondeHoleIds.has(update.hole_id)) {
      geweigerd.push(update);
      continue;
    }
    await supabase.from("scores").upsert(
      {
        speler_id: update.speler_id,
        hole_id: update.hole_id,
        slagen: update.slagen,
        status: "open",
        bijgewerkt_op: new Date().toISOString(),
      },
      { onConflict: "speler_id,hole_id" }
    );
  }

  return NextResponse.json({ ok: true, geweigerd });
}
