import { NextResponse } from "next/server";
import { laadTeamViaToken, signedFotoUrl, standVanData } from "@/lib/server/data";

export const dynamic = "force-dynamic";

/**
 * Volledige state voor de scorekeeper: tocht, holes, eigen team + spelers,
 * eigen scores en afrondingen, ranglijst en eigen fotoalbum.
 */
export async function GET(
  _request: Request,
  { params }: { params: Promise<{ token: string }> }
) {
  const { token } = await params;
  const resultaat = await laadTeamViaToken(token);
  if (!resultaat) return NextResponse.json({ error: "Onbekend team" }, { status: 404 });
  const { team, data } = resultaat;

  const spelers = data.spelers.filter((s) => s.team_id === team.id);
  const spelerIds = new Set(spelers.map((s) => s.id));
  const scores = data.scores.filter((sc) => spelerIds.has(sc.speler_id));
  const afrondingen = data.afrondingen.filter((a) => a.team_id === team.id);
  const stand = standVanData(data);

  const eigenFotos = data.fotos.filter((f) => f.team_id === team.id);
  const album = await Promise.all(
    eigenFotos.map(async (foto) => ({
      id: foto.id,
      hole_id: foto.hole_id,
      url: await signedFotoUrl(foto.storage_pad),
    }))
  );

  return NextResponse.json({
    tocht: {
      id: data.tocht.id,
      naam: data.tocht.naam,
      status: data.tocht.status,
    },
    team: { id: team.id, naam: team.naam },
    holes: data.holes,
    spelers,
    scores: scores.map((sc) => ({
      speler_id: sc.speler_id,
      hole_id: sc.hole_id,
      slagen: sc.slagen,
    })),
    afrondingen: afrondingen.map((a) => ({
      hole_id: a.hole_id,
      opdracht_voltooid: a.opdracht_voltooid,
    })),
    stand: stand.map((s) => ({
      team_id: s.team_id,
      team_naam: s.team_naam,
      positie: s.positie,
      netto: s.netto,
      afgeronde_holes: s.afgeronde_holes,
      huidige_hole_volgorde: s.huidige_hole_volgorde,
    })),
    album: album.filter((f) => f.url),
  });
}
