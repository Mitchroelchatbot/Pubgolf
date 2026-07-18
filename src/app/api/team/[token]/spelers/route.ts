import { NextResponse } from "next/server";
import { createAdminClient } from "@/lib/supabase/admin";
import { laadTeamViaToken } from "@/lib/server/data";

export const dynamic = "force-dynamic";

/** Join: scorekeeper vult de spelersnamen in (eenmalig, max 10). */
export async function POST(
  request: Request,
  { params }: { params: Promise<{ token: string }> }
) {
  const { token } = await params;
  const resultaat = await laadTeamViaToken(token);
  if (!resultaat) return NextResponse.json({ error: "Onbekend team" }, { status: 404 });
  const { team, data } = resultaat;

  const body = (await request.json()) as { namen?: string[] };
  const namen = (body.namen ?? [])
    .map((n) => String(n).trim())
    .filter((n) => n.length > 0);

  if (namen.length === 0) {
    return NextResponse.json({ error: "Vul minstens één speler in" }, { status: 400 });
  }
  if (namen.length > 10) {
    return NextResponse.json({ error: "Maximaal 10 spelers per team" }, { status: 400 });
  }

  const bestaand = data.spelers.filter((s) => s.team_id === team.id);
  if (bestaand.length > 0) {
    // Al gejoined (bijv. tweede apparaat of herlaad): niet dupliceren.
    return NextResponse.json({ ok: true, al_gejoined: true });
  }

  const supabase = createAdminClient();
  const { error } = await supabase
    .from("spelers")
    .insert(namen.map((naam) => ({ team_id: team.id, naam })));
  if (error) {
    return NextResponse.json({ error: "Opslaan mislukt" }, { status: 500 });
  }
  return NextResponse.json({ ok: true });
}
