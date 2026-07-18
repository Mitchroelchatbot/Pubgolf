import { NextResponse } from "next/server";
import { eisEigenTocht } from "@/lib/server/organisator";
import { laadStandData, signedFotoUrl, standVanData } from "@/lib/server/data";

export const dynamic = "force-dynamic";

/**
 * Dashboard-data voor de organisator (polling elke 15–30 sec.):
 * ranglijst, voortgang per team en de foto-feed met signed URLs.
 */
export async function GET(
  _request: Request,
  { params }: { params: Promise<{ id: string }> }
) {
  const { id } = await params;
  const toegang = await eisEigenTocht(id);
  if (!toegang) return NextResponse.json({ error: "Geen toegang" }, { status: 403 });

  const data = await laadStandData(id);
  if (!data) return NextResponse.json({ error: "Niet gevonden" }, { status: 404 });

  const stand = standVanData(data);
  const holeByid = new Map(data.holes.map((h) => [h.id, h]));
  const teamById = new Map(data.teams.map((t) => [t.id, t]));

  const fotos = await Promise.all(
    data.fotos.slice(0, 60).map(async (foto) => ({
      id: foto.id,
      team_naam: teamById.get(foto.team_id)?.naam ?? "?",
      kroegnaam: holeByid.get(foto.hole_id)?.kroegnaam ?? "?",
      geupload_op: foto.geupload_op,
      url: await signedFotoUrl(foto.storage_pad),
    }))
  );

  return NextResponse.json({
    tocht: {
      id: data.tocht.id,
      naam: data.tocht.naam,
      status: data.tocht.status,
    },
    aantal_holes: data.holes.length,
    stand,
    fotos: fotos.filter((f) => f.url),
  });
}
