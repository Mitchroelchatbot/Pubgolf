"use client";

import { useCallback, useEffect, useState } from "react";
import Link from "next/link";
import type { TeamStand } from "@/lib/types";

interface FotoFeedItem {
  id: string;
  team_naam: string;
  kroegnaam: string;
  geupload_op: string;
  url: string;
}

interface DashboardData {
  aantal_holes: number;
  stand: TeamStand[];
  fotos: FotoFeedItem[];
}

const POLL_INTERVAL_MS = 20_000;

export default function Dashboard({ tochtId }: { tochtId: string }) {
  const [data, setData] = useState<DashboardData | null>(null);
  const [fout, setFout] = useState(false);

  const laad = useCallback(async () => {
    try {
      const res = await fetch(`/api/tochten/${tochtId}/stand`, { cache: "no-store" });
      if (!res.ok) throw new Error();
      setData(await res.json());
      setFout(false);
    } catch {
      setFout(true);
    }
  }, [tochtId]);

  useEffect(() => {
    laad();
    const timer = setInterval(laad, POLL_INTERVAL_MS);
    return () => clearInterval(timer);
  }, [laad]);

  async function verwijderFoto(fotoId: string) {
    if (!confirm("Deze foto verwijderen?")) return;
    await fetch(`/api/fotos/${fotoId}`, { method: "DELETE" });
    laad();
  }

  if (!data) {
    return <p className="zacht">Dashboard laden...</p>;
  }

  return (
    <div className="kolom">
      <div className="rij" style={{ justifyContent: "space-between" }}>
        <p className="zacht">Ververst automatisch elke 20 seconden.</p>
        <div className="rij">
          <button className="knop knop--secundair" onClick={laad}>
            Vernieuwen
          </button>
          <Link className="knop" href={`/tochten/${tochtId}/dashboard/slideshow`}>
            Slideshow
          </Link>
        </div>
      </div>
      {fout && <p className="fout">Vernieuwen mislukt; laatste bekende stand wordt getoond.</p>}

      <div className="paneel">
        <h2>Ranglijst</h2>
        {data.stand.length === 0 ? (
          <p className="zacht" style={{ marginTop: "0.5rem" }}>Nog geen teams.</p>
        ) : (
          <table style={{ marginTop: "0.5rem" }}>
            <thead>
              <tr>
                <th>#</th>
                <th>Team</th>
                <th>Voortgang</th>
                <th>Slagen</th>
                <th>Bonus</th>
                <th>Netto</th>
              </tr>
            </thead>
            <tbody>
              {data.stand.map((team) => (
                <tr key={team.team_id}>
                  <td>{team.positie}</td>
                  <td>{team.team_naam}</td>
                  <td>
                    {team.huidige_hole_volgorde === null
                      ? "Klaar"
                      : `Hole ${team.huidige_hole_volgorde} van ${data.aantal_holes}`}
                    <span className="zacht"> · {team.afgeronde_holes} afgerond</span>
                  </td>
                  <td>{team.totaal_slagen}</td>
                  <td>{team.bonuspunten > 0 ? `-${team.bonuspunten}` : "0"}</td>
                  <td>
                    <strong>{team.netto}</strong>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        )}
      </div>

      <div className="paneel">
        <h2>Foto-feed</h2>
        {data.fotos.length === 0 ? (
          <p className="zacht" style={{ marginTop: "0.5rem" }}>Nog geen foto&apos;s.</p>
        ) : (
          <div className="foto-raster" style={{ marginTop: "0.75rem" }}>
            {data.fotos.map((foto) => (
              <figure key={foto.id} style={{ position: "relative" }}>
                {/* eslint-disable-next-line @next/next/no-img-element */}
                <img src={foto.url} alt={`${foto.team_naam} bij ${foto.kroegnaam}`} />
                <figcaption className="zacht" style={{ fontSize: "0.75rem" }}>
                  {foto.team_naam} · {foto.kroegnaam}
                </figcaption>
                <button
                  className="knop knop--gevaar"
                  style={{
                    position: "absolute",
                    top: 6,
                    right: 6,
                    minHeight: 0,
                    padding: "0.15rem 0.5rem",
                    fontSize: "0.75rem",
                  }}
                  onClick={() => verwijderFoto(foto.id)}
                >
                  ✕
                </button>
              </figure>
            ))}
          </div>
        )}
      </div>
    </div>
  );
}
