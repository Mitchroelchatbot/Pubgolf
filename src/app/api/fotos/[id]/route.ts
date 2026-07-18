import { NextResponse } from "next/server";
import { createAdminClient } from "@/lib/supabase/admin";
import { eisEigenTocht } from "@/lib/server/organisator";
import type { Foto, Team } from "@/lib/types";

export const dynamic = "force-dynamic";

/** Organisator verwijdert (modereert) een foto uit het eigen event. */
export async function DELETE(
  _request: Request,
  { params }: { params: Promise<{ id: string }> }
) {
  const { id } = await params;
  const supabase = createAdminClient();

  const { data: foto } = await supabase.from("fotos").select("*").eq("id", id).single();
  if (!foto) return NextResponse.json({ error: "Niet gevonden" }, { status: 404 });

  const { data: team } = await supabase
    .from("teams")
    .select("*")
    .eq("id", (foto as Foto).team_id)
    .single();
  if (!team) return NextResponse.json({ error: "Niet gevonden" }, { status: 404 });

  const toegang = await eisEigenTocht((team as Team).tocht_id);
  if (!toegang) return NextResponse.json({ error: "Geen toegang" }, { status: 403 });

  await supabase.storage.from("fotos").remove([(foto as Foto).storage_pad]);
  await supabase.from("fotos").delete().eq("id", id);
  return NextResponse.json({ ok: true });
}
