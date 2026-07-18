"use client";

import { useEffect, useState, useTransition } from "react";
import QRCode from "qrcode";
import { maakTeam, verwijderTeam } from "../../actions";
import type { Speler, Team } from "@/lib/types";

export default function TeamsBeheer({
  tochtId,
  teams,
  spelers,
  basisUrl,
}: {
  tochtId: string;
  teams: Team[];
  spelers: Speler[];
  basisUrl: string;
}) {
  const [naam, setNaam] = useState("");
  const [bezig, startTransition] = useTransition();
  const [qrCodes, setQrCodes] = useState<Record<string, string>>({});
  const [gekopieerd, setGekopieerd] = useState<string | null>(null);

  const origin =
    basisUrl || (typeof window !== "undefined" ? window.location.origin : "");

  useEffect(() => {
    let actief = true;
    (async () => {
      const codes: Record<string, string> = {};
      for (const team of teams) {
        codes[team.id] = await QRCode.toDataURL(`${origin}/team/${team.token}`, {
          width: 220,
          margin: 1,
        });
      }
      if (actief) setQrCodes(codes);
    })();
    return () => {
      actief = false;
    };
  }, [teams, origin]);

  function toevoegen(e: React.FormEvent) {
    e.preventDefault();
    if (!naam.trim()) return;
    startTransition(async () => {
      await maakTeam(tochtId, naam);
      setNaam("");
    });
  }

  async function kopieer(team: Team) {
    await navigator.clipboard.writeText(`${origin}/team/${team.token}`);
    setGekopieerd(team.id);
    setTimeout(() => setGekopieerd(null), 2000);
  }

  return (
    <div className="kolom">
      <div className="paneel">
        <h2>Nieuw team</h2>
        <form onSubmit={toevoegen} className="rij" style={{ marginTop: "0.75rem" }}>
          <input
            style={{ flex: 1, minWidth: 200 }}
            value={naam}
            onChange={(e) => setNaam(e.target.value)}
            placeholder="Teamnaam"
          />
          <button className="knop" type="submit" disabled={bezig}>
            Toevoegen
          </button>
        </form>
        <p className="zacht" style={{ marginTop: "0.5rem", fontSize: "0.85rem" }}>
          Extra teams kunnen altijd, ook tijdens de avond. Elk team krijgt een geheime
          link voor de scorekeeper. Max 10 spelers per team.
        </p>
      </div>

      {teams.map((team) => {
        const teamSpelers = spelers.filter((s) => s.team_id === team.id);
        return (
          <div key={team.id} className="paneel">
            <div className="rij" style={{ justifyContent: "space-between" }}>
              <div>
                <h2>{team.naam}</h2>
                <p className="zacht" style={{ fontSize: "0.85rem" }}>
                  {teamSpelers.length > 0
                    ? `Spelers: ${teamSpelers.map((s) => s.naam).join(", ")}`
                    : "Nog geen spelers ingevuld (doet de scorekeeper via de link)."}
                </p>
              </div>
              <button
                className="knop knop--gevaar"
                disabled={bezig || teamSpelers.length > 0}
                title={
                  teamSpelers.length > 0
                    ? "Team heeft al spelers; verwijderen kan alleen bij lege teams."
                    : undefined
                }
                onClick={() => startTransition(() => verwijderTeam(tochtId, team.id))}
              >
                Verwijderen
              </button>
            </div>
            <div className="rij" style={{ marginTop: "0.75rem", alignItems: "flex-start" }}>
              {qrCodes[team.id] && (
                // eslint-disable-next-line @next/next/no-img-element
                <img
                  src={qrCodes[team.id]}
                  alt={`QR-code voor ${team.naam}`}
                  style={{ width: 160, height: 160, borderRadius: 8, background: "#fff", padding: 6 }}
                />
              )}
              <div className="kolom" style={{ flex: 1, minWidth: 220 }}>
                <label>Team-link (geheim)</label>
                <input readOnly value={`${origin}/team/${team.token}`} onFocus={(e) => e.target.select()} />
                <button className="knop knop--secundair" onClick={() => kopieer(team)}>
                  {gekopieerd === team.id ? "Gekopieerd!" : "Kopieer link"}
                </button>
              </div>
            </div>
          </div>
        );
      })}
    </div>
  );
}
