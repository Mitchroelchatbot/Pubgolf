import { NextResponse } from "next/server";
import { createAdminClient } from "@/lib/supabase/admin";
import { eisEigenTocht } from "@/lib/server/organisator";

export const dynamic = "force-dynamic";

interface CorrectieBody {
  team_id: string;
  hole_id: string;
  toelichting: string;
  wijzigingen: { speler_id: string; nieuwe_slagen: number }[];
  opdracht_voltooid?: boolean;
}

/**
 * Correctie van een afgeronde hole door de organisator.
 * Elke wijziging wordt gelogd (wie, wat, wanneer) in `correcties`.
 */
export async function POST(
  request: Request,
  { params }: { params: Promise<{ id: string }> }
) {
  const { id } = await params;
  const toegang = await eisEigenTocht(id);
  if (!toegang) return NextResponse.json({ error: "Geen toegang" }, { status: 403 });

  const body = (await request.json()) as CorrectieBody;
  if (!body.toelichting?.trim()) {
    return NextResponse.json({ error: "Toelichting is verplicht" }, { status: 400 });
  }
  if (!body.team_id || !body.hole_id) {
    return NextResponse.json({ error: "Team en hole zijn verplicht" }, { status: 400 });
  }

  const supabase = createAdminClient();

  // Controleer dat team en hole bij deze tocht horen.
  const [{ data: team }, { data: hole }] = await Promise.all([
    supabase.from("teams").select("id").eq("id", body.team_id).eq("tocht_id", id).single(),
    supabase.from("holes").select("id").eq("id", body.hole_id).eq("tocht_id", id).single(),
  ]);
  if (!team || !hole) {
    return NextResponse.json({ error: "Team of hole niet gevonden" }, { status: 404 });
  }

  const { data: afronding } = await supabase
    .from("hole_afrondingen")
    .select("*")
    .eq("team_id", body.team_id)
    .eq("hole_id", body.hole_id)
    .single();
  if (!afronding) {
    return NextResponse.json(
      { error: "Alleen afgeronde holes kunnen worden gecorrigeerd" },
      { status: 400 }
    );
  }

  for (const wijziging of body.wijzigingen ?? []) {
    if (wijziging.nieuwe_slagen < 0 || wijziging.nieuwe_slagen > 9) {
      return NextResponse.json({ error: "Slagen moeten 0–9 zijn" }, { status: 400 });
    }
    const { data: huidige } = await supabase
      .from("scores")
      .select("*")
      .eq("speler_id", wijziging.speler_id)
      .eq("hole_id", body.hole_id)
      .maybeSingle();

    if (huidige && huidige.slagen === wijziging.nieuwe_slagen) continue;

    await supabase.from("scores").upsert(
      {
        speler_id: wijziging.speler_id,
        hole_id: body.hole_id,
        slagen: wijziging.nieuwe_slagen,
        status: "afgerond",
        bijgewerkt_op: new Date().toISOString(),
      },
      { onConflict: "speler_id,hole_id" }
    );
    await supabase.from("correcties").insert({
      organisator_id: toegang.user.id,
      team_id: body.team_id,
      hole_id: body.hole_id,
      speler_id: wijziging.speler_id,
      oude_slagen: huidige?.slagen ?? null,
      nieuwe_slagen: wijziging.nieuwe_slagen,
      toelichting: body.toelichting.trim(),
    });
  }

  if (
    typeof body.opdracht_voltooid === "boolean" &&
    body.opdracht_voltooid !== afronding.opdracht_voltooid
  ) {
    await supabase
      .from("hole_afrondingen")
      .update({ opdracht_voltooid: body.opdracht_voltooid })
      .eq("team_id", body.team_id)
      .eq("hole_id", body.hole_id);
    await supabase.from("correcties").insert({
      organisator_id: toegang.user.id,
      team_id: body.team_id,
      hole_id: body.hole_id,
      speler_id: null,
      oude_slagen: null,
      nieuwe_slagen: null,
      toelichting: `Opdracht voltooid: ${afronding.opdracht_voltooid} → ${body.opdracht_voltooid}. ${body.toelichting.trim()}`,
    });
  }

  return NextResponse.json({ ok: true });
}
