import { NextResponse } from "next/server";
import { createAdminClient } from "@/lib/supabase/admin";
import { laadTeamViaToken } from "@/lib/server/data";

export const dynamic = "force-dynamic";
export const maxDuration = 30;

const MAX_BYTES = 5 * 1024 * 1024;

/** Foto-upload door de scorekeeper (client-side al gecomprimeerd). */
export async function POST(
  request: Request,
  { params }: { params: Promise<{ token: string }> }
) {
  const { token } = await params;
  const resultaat = await laadTeamViaToken(token);
  if (!resultaat) return NextResponse.json({ error: "Onbekend team" }, { status: 404 });
  const { team, data } = resultaat;

  const form = await request.formData();
  const bestand = form.get("bestand");
  const holeId = String(form.get("hole_id") ?? "");

  if (!(bestand instanceof File)) {
    return NextResponse.json({ error: "Geen bestand" }, { status: 400 });
  }
  if (bestand.size > MAX_BYTES) {
    return NextResponse.json({ error: "Bestand te groot" }, { status: 413 });
  }
  const hole = data.holes.find((h) => h.id === holeId);
  if (!hole) return NextResponse.json({ error: "Onbekende hole" }, { status: 404 });

  const supabase = createAdminClient();
  const pad = `${data.tocht.id}/${team.id}/${hole.id}/${crypto.randomUUID()}.jpg`;

  const { error: uploadFout } = await supabase.storage
    .from("fotos")
    .upload(pad, await bestand.arrayBuffer(), { contentType: "image/jpeg" });
  if (uploadFout) {
    return NextResponse.json({ error: "Upload mislukt" }, { status: 500 });
  }

  const { error: dbFout } = await supabase.from("fotos").insert({
    team_id: team.id,
    hole_id: hole.id,
    storage_pad: pad,
  });
  if (dbFout) {
    await supabase.storage.from("fotos").remove([pad]);
    return NextResponse.json({ error: "Opslaan mislukt" }, { status: 500 });
  }

  return NextResponse.json({ ok: true });
}
