import type { Foto, Hole, HoleAfronding, Score, Speler, Team, TeamStand } from "./types";

/** Kleur t.o.v. par: <= par groen, par+1 oranje, hoger rood. */
export function scoreKleur(slagen: number, par: number): "groen" | "oranje" | "rood" {
  if (slagen <= par) return "groen";
  if (slagen === par + 1) return "oranje";
  return "rood";
}

/**
 * Berekent de ranglijst.
 * Winnaar: laagste (totaal slagen - bonuspunten).
 * Gelijkspel: minste slagen op de laatste hole van de tocht.
 * Bonuspunten tellen alleen als de hole is afgerond met opdracht_voltooid
 * én er minstens één foto van het team bij die hole is.
 */
export function berekenRanglijst(input: {
  holes: Hole[];
  teams: Team[];
  spelers: Speler[];
  scores: Score[];
  afrondingen: HoleAfronding[];
  fotos: Pick<Foto, "team_id" | "hole_id">[];
}): TeamStand[] {
  const holesOpVolgorde = [...input.holes].sort((a, b) => a.volgorde - b.volgorde);
  const laatsteHole = holesOpVolgorde[holesOpVolgorde.length - 1];
  const holeById = new Map(input.holes.map((h) => [h.id, h]));
  const spelersPerTeam = new Map<string, Set<string>>();
  for (const s of input.spelers) {
    if (!spelersPerTeam.has(s.team_id)) spelersPerTeam.set(s.team_id, new Set());
    spelersPerTeam.get(s.team_id)!.add(s.id);
  }

  const standen: TeamStand[] = input.teams.map((team) => {
    const spelerIds = spelersPerTeam.get(team.id) ?? new Set<string>();
    const teamScores = input.scores.filter((sc) => spelerIds.has(sc.speler_id));
    const teamAfrondingen = input.afrondingen.filter((a) => a.team_id === team.id);
    const afgerondeHoleIds = new Set(teamAfrondingen.map((a) => a.hole_id));

    // Alleen scores van afgeronde holes tellen mee in de stand.
    const geteldeScores = teamScores.filter((sc) => afgerondeHoleIds.has(sc.hole_id));
    const totaalSlagen = geteldeScores.reduce((sum, sc) => sum + sc.slagen, 0);

    let bonus = 0;
    for (const afronding of teamAfrondingen) {
      const hole = holeById.get(afronding.hole_id);
      if (!hole?.bonuspunten || !hole.opdracht_tekst) continue;
      const heeftFoto = input.fotos.some(
        (f) => f.team_id === team.id && f.hole_id === afronding.hole_id
      );
      if (afronding.opdracht_voltooid && heeftFoto) bonus += hole.bonuspunten;
    }

    const laatsteHoleSlagen = laatsteHole
      ? geteldeScores
          .filter((sc) => sc.hole_id === laatsteHole.id)
          .reduce((sum, sc) => sum + sc.slagen, 0)
      : 0;

    const volgendeHole = holesOpVolgorde.find((h) => !afgerondeHoleIds.has(h.id));

    return {
      team_id: team.id,
      team_naam: team.naam,
      totaal_slagen: totaalSlagen,
      bonuspunten: bonus,
      netto: totaalSlagen - bonus,
      afgeronde_holes: afgerondeHoleIds.size,
      laatste_hole_slagen: laatsteHoleSlagen,
      huidige_hole_volgorde: volgendeHole ? volgendeHole.volgorde : null,
      positie: 0,
    };
  });

  standen.sort((a, b) => {
    // Teams met meer afgeronde holes eerst ranken zou oneerlijk zijn tijdens
    // het spel; we ranken puur op netto en de officiële tiebreak.
    if (a.netto !== b.netto) return a.netto - b.netto;
    return a.laatste_hole_slagen - b.laatste_hole_slagen;
  });
  standen.forEach((stand, index) => {
    stand.positie = index + 1;
  });
  return standen;
}
