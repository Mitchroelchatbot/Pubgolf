import { eisEigenTocht } from "@/lib/server/organisator";
import { laadStandData, standVanData } from "@/lib/server/data";

export const dynamic = "force-dynamic";

function csvVeld(waarde: string | number): string {
  const tekst = String(waarde);
  if (/[";\n]/.test(tekst)) return `"${tekst.replace(/"/g, '""')}"`;
  return tekst;
}

/**
 * CSV-export: eindstand + factuurbasis.
 * Niet-gespeelde teams (0 afgeronde holes) worden niet gefactureerd.
 */
export async function GET(
  _request: Request,
  { params }: { params: Promise<{ id: string }> }
) {
  const { id } = await params;
  const toegang = await eisEigenTocht(id);
  if (!toegang) return new Response("Geen toegang", { status: 403 });

  const data = await laadStandData(id);
  if (!data) return new Response("Niet gevonden", { status: 404 });
  const stand = standVanData(data);

  const spelersPerTeam = new Map<string, number>();
  for (const speler of data.spelers) {
    spelersPerTeam.set(speler.team_id, (spelersPerTeam.get(speler.team_id) ?? 0) + 1);
  }

  const kop = [
    "positie",
    "team",
    "aantal_spelers",
    "afgeronde_holes",
    "totaal_slagen",
    "bonuspunten",
    "netto_score",
    "factureren",
  ];
  const rijen = stand.map((team) => [
    team.positie,
    team.team_naam,
    spelersPerTeam.get(team.team_id) ?? 0,
    team.afgeronde_holes,
    team.totaal_slagen,
    team.bonuspunten,
    team.netto,
    team.afgeronde_holes > 0 ? "ja" : "nee",
  ]);

  const inhoud = [kop, ...rijen]
    .map((rij) => rij.map(csvVeld).join(";"))
    .join("\r\n");

  const bestandsnaam = `pubgolf-${data.tocht.naam.replace(/[^\w-]+/g, "_")}-eindstand.csv`;
  return new Response("﻿" + inhoud, {
    headers: {
      "Content-Type": "text/csv; charset=utf-8",
      "Content-Disposition": `attachment; filename="${bestandsnaam}"`,
    },
  });
}
