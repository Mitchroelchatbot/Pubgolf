"use client";

import { useMemo, useState } from "react";
import { useRouter } from "next/navigation";
import type { Hole, HoleAfronding, Score, Speler, Team } from "@/lib/types";
import type { CorrectieLogItem } from "./page";

export default function CorrectieScherm({
  tochtId,
  teams,
  holes,
  spelers,
  scores,
  afrondingen,
  log,
}: {
  tochtId: string;
  teams: Team[];
  holes: Hole[];
  spelers: Speler[];
  scores: Score[];
  afrondingen: HoleAfronding[];
  log: CorrectieLogItem[];
}) {
  const router = useRouter();
  const [teamId, setTeamId] = useState("");
  const [holeId, setHoleId] = useState("");
  const [slagen, setSlagen] = useState<Record<string, number>>({});
  const [opdrachtVoltooid, setOpdrachtVoltooid] = useState(false);
  const [toelichting, setToelichting] = useState("");
  const [melding, setMelding] = useState<string | null>(null);
  const [bezig, setBezig] = useState(false);

  const afgerondeHoles = useMemo(() => {
    if (!teamId) return [];
    const holeIds = new Set(
      afrondingen.filter((a) => a.team_id === teamId).map((a) => a.hole_id)
    );
    return holes.filter((h) => holeIds.has(h.id));
  }, [teamId, afrondingen, holes]);

  const teamSpelers = useMemo(
    () => spelers.filter((s) => s.team_id === teamId),
    [teamId, spelers]
  );

  function kiesHole(nieuweHoleId: string) {
    setHoleId(nieuweHoleId);
    const bestaande: Record<string, number> = {};
    for (const speler of spelers.filter((s) => s.team_id === teamId)) {
      const score = scores.find(
        (sc) => sc.speler_id === speler.id && sc.hole_id === nieuweHoleId
      );
      bestaande[speler.id] = score?.slagen ?? 0;
    }
    setSlagen(bestaande);
    const afronding = afrondingen.find(
      (a) => a.team_id === teamId && a.hole_id === nieuweHoleId
    );
    setOpdrachtVoltooid(afronding?.opdracht_voltooid ?? false);
  }

  async function opslaan() {
    if (!toelichting.trim()) {
      setMelding("Een toelichting (logregel) is verplicht.");
      return;
    }
    setBezig(true);
    setMelding(null);
    try {
      const res = await fetch(`/api/tochten/${tochtId}/correcties`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          team_id: teamId,
          hole_id: holeId,
          toelichting,
          opdracht_voltooid: opdrachtVoltooid,
          wijzigingen: teamSpelers.map((speler) => ({
            speler_id: speler.id,
            nieuwe_slagen: slagen[speler.id] ?? 0,
          })),
        }),
      });
      if (!res.ok) {
        const data = await res.json().catch(() => ({}));
        throw new Error(data.error ?? "Opslaan mislukt");
      }
      setMelding("Correctie opgeslagen en gelogd.");
      setToelichting("");
      router.refresh();
    } catch (e) {
      setMelding(e instanceof Error ? e.message : "Opslaan mislukt");
    } finally {
      setBezig(false);
    }
  }

  return (
    <div className="kolom">
      <div className="paneel kolom">
        <h2>Afgeronde hole corrigeren</h2>
        <p className="zacht" style={{ fontSize: "0.85rem" }}>
          Alleen afgeronde holes zijn te corrigeren. Elke wijziging wordt gelogd met
          wie, wat en wanneer.
        </p>
        <div className="rij">
          <div style={{ flex: 1, minWidth: 180 }}>
            <label>Team</label>
            <select
              value={teamId}
              onChange={(e) => {
                setTeamId(e.target.value);
                setHoleId("");
              }}
            >
              <option value="">Kies team...</option>
              {teams.map((t) => (
                <option key={t.id} value={t.id}>
                  {t.naam}
                </option>
              ))}
            </select>
          </div>
          <div style={{ flex: 1, minWidth: 180 }}>
            <label>Afgeronde hole</label>
            <select value={holeId} onChange={(e) => kiesHole(e.target.value)} disabled={!teamId}>
              <option value="">Kies hole...</option>
              {afgerondeHoles.map((h) => (
                <option key={h.id} value={h.id}>
                  Hole {h.volgorde} · {h.kroegnaam}
                </option>
              ))}
            </select>
          </div>
        </div>

        {holeId && (
          <>
            {teamSpelers.map((speler) => (
              <div key={speler.id} className="rij">
                <span style={{ flex: 1 }}>{speler.naam}</span>
                <input
                  type="number"
                  min={0}
                  max={9}
                  style={{ width: 90 }}
                  value={slagen[speler.id] ?? 0}
                  onChange={(e) =>
                    setSlagen((huidig) => ({
                      ...huidig,
                      [speler.id]: Math.max(0, Math.min(9, Number(e.target.value))),
                    }))
                  }
                />
              </div>
            ))}
            {holes.find((h) => h.id === holeId)?.opdracht_tekst && (
              <label className="rij" style={{ color: "var(--tekst)" }}>
                <input
                  type="checkbox"
                  style={{ width: "auto", minHeight: 0 }}
                  checked={opdrachtVoltooid}
                  onChange={(e) => setOpdrachtVoltooid(e.target.checked)}
                />
                Opdracht voltooid
              </label>
            )}
            <div>
              <label>Toelichting (verplicht, komt in het log)</label>
              <textarea
                value={toelichting}
                onChange={(e) => setToelichting(e.target.value)}
                placeholder="Bijv. score verkeerd ingevuld door scorekeeper"
              />
            </div>
            <div className="rij">
              <button className="knop" onClick={opslaan} disabled={bezig}>
                {bezig ? "Opslaan..." : "Correctie opslaan"}
              </button>
              {melding && <span className="zacht">{melding}</span>}
            </div>
          </>
        )}
      </div>

      <div className="paneel">
        <h2>Correctielog</h2>
        {log.length === 0 ? (
          <p className="zacht" style={{ marginTop: "0.5rem" }}>Nog geen correcties.</p>
        ) : (
          <table style={{ marginTop: "0.5rem" }}>
            <thead>
              <tr>
                <th>Wanneer</th>
                <th>Team</th>
                <th>Hole</th>
                <th>Speler</th>
                <th>Wijziging</th>
                <th>Toelichting</th>
              </tr>
            </thead>
            <tbody>
              {log.map((item) => (
                <tr key={item.id}>
                  <td>{new Date(item.aangemaakt_op).toLocaleString("nl-NL")}</td>
                  <td>{item.team_naam}</td>
                  <td>{item.kroegnaam}</td>
                  <td>{item.speler_naam ?? "—"}</td>
                  <td>
                    {item.oude_slagen !== null || item.nieuwe_slagen !== null
                      ? `${item.oude_slagen ?? "—"} → ${item.nieuwe_slagen ?? "—"}`
                      : "opdracht"}
                  </td>
                  <td>{item.toelichting}</td>
                </tr>
              ))}
            </tbody>
          </table>
        )}
      </div>
    </div>
  );
}
