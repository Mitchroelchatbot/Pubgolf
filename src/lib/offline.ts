"use client";

/**
 * Offline-buffer voor de scorekeeper. Alle mutaties gaan eerst in een wachtrij
 * in localStorage en worden op de achtergrond gesynct zodra er verbinding is.
 * Conflictregel: laatste schrijfactie wint binnen een open hole; afgeronde
 * holes accepteren geen sync-updates meer (de server weigert ze).
 */

export type WachtrijOp =
  | { type: "score"; hole_id: string; speler_id: string; slagen: number; ts: number }
  | {
      type: "afronden";
      hole_id: string;
      opdracht_voltooid: boolean;
      scores: { speler_id: string; slagen: number }[];
      ts: number;
    }
  | { type: "foto"; hole_id: string; dataUrl: string; ts: number };

function sleutel(token: string) {
  return `pubgolf-wachtrij-${token}`;
}

export function leesWachtrij(token: string): WachtrijOp[] {
  if (typeof window === "undefined") return [];
  try {
    return JSON.parse(localStorage.getItem(sleutel(token)) ?? "[]");
  } catch {
    return [];
  }
}

export function schrijfWachtrij(token: string, ops: WachtrijOp[]) {
  try {
    localStorage.setItem(sleutel(token), JSON.stringify(ops));
  } catch {
    // localStorage vol (bijv. veel foto's in de wachtrij): laat scores voorgaan
    // door de oudste foto-ops te laten vallen.
    const zonderOudsteFoto = [...ops];
    const fotoIndex = zonderOudsteFoto.findIndex((op) => op.type === "foto");
    if (fotoIndex >= 0) {
      zonderOudsteFoto.splice(fotoIndex, 1);
      schrijfWachtrij(token, zonderOudsteFoto);
    }
  }
}

export function voegOpToe(token: string, op: WachtrijOp) {
  const ops = leesWachtrij(token);
  if (op.type === "score") {
    // Coalesce: alleen de laatste score per speler+hole hoeft te syncen.
    const zonderOude = ops.filter(
      (bestaande) =>
        !(
          bestaande.type === "score" &&
          bestaande.speler_id === op.speler_id &&
          bestaande.hole_id === op.hole_id
        )
    );
    schrijfWachtrij(token, [...zonderOude, op]);
  } else {
    schrijfWachtrij(token, [...ops, op]);
  }
}

function dataUrlNaarBlob(dataUrl: string): Blob {
  const [meta, base64] = dataUrl.split(",");
  const mime = meta.match(/data:(.*?);/)?.[1] ?? "image/jpeg";
  const binair = atob(base64);
  const bytes = new Uint8Array(binair.length);
  for (let i = 0; i < binair.length; i++) bytes[i] = binair.charCodeAt(i);
  return new Blob([bytes], { type: mime });
}

let bezigMetSyncen = false;

/**
 * Probeert de hele wachtrij te versturen, in volgorde. Stopt bij een
 * netwerkfout (volgende poging pakt het weer op). Geweigerde score-updates
 * (hole al afgerond) worden weggegooid.
 */
export async function syncWachtrij(token: string): Promise<boolean> {
  if (bezigMetSyncen) return false;
  bezigMetSyncen = true;
  try {
    let ops = leesWachtrij(token);
    while (ops.length > 0) {
      const op = ops[0];
      try {
        if (op.type === "score") {
          // Verstuur alle score-ops vooraan de wachtrij in één batch.
          const batch: typeof op[] = [];
          for (const kandidaat of ops) {
            if (kandidaat.type === "score") batch.push(kandidaat);
            else break;
          }
          const res = await fetch(`/api/team/${token}/scores`, {
            method: "POST",
            headers: { "Content-Type": "application/json" },
            body: JSON.stringify({
              updates: batch.map((b) => ({
                hole_id: b.hole_id,
                speler_id: b.speler_id,
                slagen: b.slagen,
              })),
            }),
          });
          if (!res.ok) return false;
          ops = ops.slice(batch.length);
        } else if (op.type === "afronden") {
          const res = await fetch(`/api/team/${token}/afronden`, {
            method: "POST",
            headers: { "Content-Type": "application/json" },
            body: JSON.stringify({
              hole_id: op.hole_id,
              opdracht_voltooid: op.opdracht_voltooid,
              scores: op.scores,
            }),
          });
          if (!res.ok && res.status !== 404) return false;
          ops = ops.slice(1);
        } else {
          const vorm = new FormData();
          vorm.append("hole_id", op.hole_id);
          vorm.append("bestand", dataUrlNaarBlob(op.dataUrl), "foto.jpg");
          const res = await fetch(`/api/team/${token}/fotos`, {
            method: "POST",
            body: vorm,
          });
          if (!res.ok && res.status !== 404 && res.status !== 413) return false;
          ops = ops.slice(1);
        }
        schrijfWachtrij(token, ops);
      } catch {
        return false; // offline: volgende sync-poging probeert opnieuw
      }
    }
    return true;
  } finally {
    bezigMetSyncen = false;
  }
}

export function wachtrijLengte(token: string): number {
  return leesWachtrij(token).length;
}
