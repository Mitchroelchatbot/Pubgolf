export type TochtStatus = "concept" | "actief" | "afgerond";

export interface Tocht {
  id: string;
  organisator_id: string;
  naam: string;
  datum: string;
  aantal_deelnemers: number;
  status: TochtStatus;
  aangemaakt_op: string;
}

export interface Hole {
  id: string;
  tocht_id: string;
  volgorde: number;
  kroegnaam: string;
  drankje: string;
  par: number;
  opdracht_tekst: string | null;
  bonuspunten: number | null;
}

export interface Team {
  id: string;
  tocht_id: string;
  naam: string;
  token: string;
  aangemaakt_op: string;
}

export interface Speler {
  id: string;
  team_id: string;
  naam: string;
}

export interface Score {
  id: string;
  speler_id: string;
  hole_id: string;
  slagen: number;
  status: "open" | "afgerond";
  bijgewerkt_op: string;
}

export interface HoleAfronding {
  team_id: string;
  hole_id: string;
  opdracht_voltooid: boolean;
  afgerond_op: string;
}

export interface Foto {
  id: string;
  team_id: string;
  hole_id: string;
  storage_pad: string;
  geupload_op: string;
  verloopt_op: string;
}

/** Stand van één team, zoals berekend in lib/scoring.ts */
export interface TeamStand {
  team_id: string;
  team_naam: string;
  totaal_slagen: number;
  bonuspunten: number;
  netto: number;
  afgeronde_holes: number;
  laatste_hole_slagen: number;
  /** volgorde-nummer van de hole waar het team nu aan bezig is (of null indien klaar) */
  huidige_hole_volgorde: number | null;
  positie: number;
}
