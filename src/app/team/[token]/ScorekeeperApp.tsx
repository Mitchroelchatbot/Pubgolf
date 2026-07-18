"use client";

import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { comprimeerFoto } from "@/lib/fotoCompressie";
import {
  leesWachtrij,
  syncWachtrij,
  voegOpToe,
  wachtrijLengte,
} from "@/lib/offline";
import { scoreKleur } from "@/lib/scoring";
import type { Hole } from "@/lib/types";

interface ServerState {
  tocht: { id: string; naam: string; status: string };
  team: { id: string; naam: string };
  holes: Hole[];
  spelers: { id: string; naam: string }[];
  scores: { speler_id: string; hole_id: string; slagen: number }[];
  afrondingen: { hole_id: string; opdracht_voltooid: boolean }[];
  stand: {
    team_id: string;
    team_naam: string;
    positie: number;
    netto: number;
    afgeronde_holes: number;
    huidige_hole_volgorde: number | null;
  }[];
  album: { id: string; hole_id: string; url: string }[];
}

interface LokaleOverlay {
  scores: Record<string, number>; // `${hole_id}:${speler_id}` -> slagen
  afgerondeHoles: string[];
  opdrachtVoltooid: Record<string, boolean>; // hole_id -> voltooid
}

const POLL_MS = 25_000;
const SYNC_MS = 5_000;

function overlaySleutel(token: string) {
  return `pubgolf-lokaal-${token}`;
}

function leesOverlay(token: string): LokaleOverlay {
  if (typeof window === "undefined")
    return { scores: {}, afgerondeHoles: [], opdrachtVoltooid: {} };
  try {
    const bewaard = JSON.parse(localStorage.getItem(overlaySleutel(token)) ?? "null");
    if (bewaard) return bewaard;
  } catch {
    // val terug op lege overlay
  }
  return { scores: {}, afgerondeHoles: [], opdrachtVoltooid: {} };
}

export default function ScorekeeperApp({ token }: { token: string }) {
  const [server, setServer] = useState<ServerState | null>(null);
  const [laadFout, setLaadFout] = useState(false);
  const [overlay, setOverlay] = useState<LokaleOverlay>(() => leesOverlay(token));
  const [weergave, setWeergave] = useState<"spel" | "ranglijst">("spel");
  const [wachtrij, setWachtrij] = useState(0);
  const [afrondArm, setAfrondArm] = useState(false);
  const [netAfgerond, setNetAfgerond] = useState<string | null>(null); // hole_id
  const [fotoBezig, setFotoBezig] = useState(false);
  const afrondTimer = useRef<ReturnType<typeof setTimeout> | null>(null);

  const bewaarOverlay = useCallback(
    (nieuw: LokaleOverlay) => {
      setOverlay(nieuw);
      try {
        localStorage.setItem(overlaySleutel(token), JSON.stringify(nieuw));
      } catch {
        // opslag vol: scores blijven in elk geval in de sync-wachtrij staan
      }
    },
    [token]
  );

  const laadServer = useCallback(async () => {
    try {
      const res = await fetch(`/api/team/${token}`, { cache: "no-store" });
      if (!res.ok) {
        setLaadFout(true);
        return;
      }
      const state = (await res.json()) as ServerState;
      setServer(state);
      setLaadFout(false);
      // Ruim lokale overlay op voor holes die de server al kent als afgerond.
      setOverlay((huidig) => {
        const serverAfgerond = new Set(state.afrondingen.map((a) => a.hole_id));
        const nogLokaal = huidig.afgerondeHoles.filter((id) => !serverAfgerond.has(id));
        if (nogLokaal.length === huidig.afgerondeHoles.length) return huidig;
        const nieuw = { ...huidig, afgerondeHoles: nogLokaal };
        try {
          localStorage.setItem(overlaySleutel(token), JSON.stringify(nieuw));
        } catch {
          // genegeerd
        }
        return nieuw;
      });
    } catch {
      // offline: lokale staat blijft leidend
    }
  }, [token]);

  const sync = useCallback(async () => {
    if (leesWachtrij(token).length > 0) {
      await syncWachtrij(token);
    }
    setWachtrij(wachtrijLengte(token));
  }, [token]);

  useEffect(() => {
    laadServer();
    sync();
    const pollTimer = setInterval(laadServer, POLL_MS);
    const syncTimer = setInterval(sync, SYNC_MS);
    const bijOnline = () => {
      sync();
      laadServer();
    };
    window.addEventListener("online", bijOnline);
    return () => {
      clearInterval(pollTimer);
      clearInterval(syncTimer);
      window.removeEventListener("online", bijOnline);
    };
  }, [laadServer, sync]);

  // Afgeleide staat -----------------------------------------------------------
  const afgerond = useMemo(() => {
    const ids = new Set(overlay.afgerondeHoles);
    for (const a of server?.afrondingen ?? []) ids.add(a.hole_id);
    return ids;
  }, [server, overlay.afgerondeHoles]);

  const holes = useMemo(
    () => [...(server?.holes ?? [])].sort((a, b) => a.volgorde - b.volgorde),
    [server]
  );
  const huidigeHole = holes.find((h) => !afgerond.has(h.id)) ?? null;
  const klaar = holes.length > 0 && huidigeHole === null;

  function scoreVan(holeId: string, spelerId: string): number {
    const lokaal = overlay.scores[`${holeId}:${spelerId}`];
    if (lokaal !== undefined) return lokaal;
    return (
      server?.scores.find((s) => s.hole_id === holeId && s.speler_id === spelerId)
        ?.slagen ?? 0
    );
  }

  function wijzigScore(holeId: string, spelerId: string, delta: number) {
    const nieuw = Math.max(0, Math.min(9, scoreVan(holeId, spelerId) + delta));
    bewaarOverlay({
      ...overlay,
      scores: { ...overlay.scores, [`${holeId}:${spelerId}`]: nieuw },
    });
    voegOpToe(token, {
      type: "score",
      hole_id: holeId,
      speler_id: spelerId,
      slagen: nieuw,
      ts: Date.now(),
    });
    setWachtrij(wachtrijLengte(token));
    void sync();
  }

  function toggleOpdracht(holeId: string, voltooid: boolean) {
    bewaarOverlay({
      ...overlay,
      opdrachtVoltooid: { ...overlay.opdrachtVoltooid, [holeId]: voltooid },
    });
  }

  function rondHoleAf(hole: Hole) {
    if (!afrondArm) {
      setAfrondArm(true);
      // Tweede knop valt na 3 seconden terug.
      afrondTimer.current = setTimeout(() => setAfrondArm(false), 3000);
      return;
    }
    if (afrondTimer.current) clearTimeout(afrondTimer.current);
    setAfrondArm(false);

    const scores = (server?.spelers ?? []).map((speler) => ({
      speler_id: speler.id,
      slagen: scoreVan(hole.id, speler.id),
    }));
    bewaarOverlay({
      ...overlay,
      afgerondeHoles: [...overlay.afgerondeHoles, hole.id],
    });
    voegOpToe(token, {
      type: "afronden",
      hole_id: hole.id,
      opdracht_voltooid: overlay.opdrachtVoltooid[hole.id] ?? false,
      scores,
      ts: Date.now(),
    });
    setWachtrij(wachtrijLengte(token));
    setNetAfgerond(hole.id);
    void sync();
  }

  async function kiesFoto(hole: Hole, bestand: File) {
    setFotoBezig(true);
    try {
      const dataUrl = await comprimeerFoto(bestand);
      voegOpToe(token, { type: "foto", hole_id: hole.id, dataUrl, ts: Date.now() });
      setWachtrij(wachtrijLengte(token));
      void sync();
    } finally {
      setFotoBezig(false);
    }
  }

  // Weergaven -----------------------------------------------------------------
  if (laadFout && !server) {
    return (
      <main className="container">
        <div className="paneel">
          <h1>Team niet gevonden</h1>
          <p className="zacht">Controleer de link die je van de organisator kreeg.</p>
        </div>
      </main>
    );
  }
  if (!server) {
    return (
      <main className="container">
        <p className="zacht">Laden...</p>
      </main>
    );
  }

  if (server.spelers.length === 0) {
    return <JoinScherm token={token} teamNaam={server.team.naam} naJoin={laadServer} />;
  }

  const eigenStand = server.stand.find((s) => s.team_id === server.team.id);

  return (
    <main className="container" style={{ maxWidth: 520, paddingBottom: "3rem" }}>
      {/* Kopbalk: teamnaam + positie-indicator (tik = ranglijst) + syncstatus */}
      <div className="rij" style={{ justifyContent: "space-between", marginBottom: "0.75rem" }}>
        <div>
          <strong>{server.team.naam}</strong>
          <div className="zacht" style={{ fontSize: "0.8rem" }}>
            {server.tocht.naam}
          </div>
        </div>
        <button
          className="knop knop--secundair"
          onClick={() => setWeergave(weergave === "spel" ? "ranglijst" : "spel")}
        >
          {weergave === "spel"
            ? `#${eigenStand?.positie ?? "-"} · ranglijst`
            : "← terug naar scorecard"}
        </button>
      </div>
      {wachtrij > 0 && (
        <p className="zacht" style={{ fontSize: "0.8rem", marginBottom: "0.5rem" }}>
          ⏳ {wachtrij} wijziging{wachtrij === 1 ? "" : "en"} in de wachtrij — wordt
          gesynct zodra er verbinding is. Je kunt gewoon doorspelen.
        </p>
      )}

      {weergave === "ranglijst" ? (
        <Ranglijst stand={server.stand} eigenTeamId={server.team.id} />
      ) : klaar ? (
        <Eindstand server={server} />
      ) : huidigeHole ? (
        <Scorecard
          hole={huidigeHole}
          holeNummer={holes.indexOf(huidigeHole) + 1}
          aantalHoles={holes.length}
          volgende={holes[holes.indexOf(huidigeHole) + 1] ?? null}
          spelers={server.spelers}
          scoreVan={scoreVan}
          wijzigScore={wijzigScore}
          opdrachtVoltooid={overlay.opdrachtVoltooid[huidigeHole.id] ?? false}
          toggleOpdracht={toggleOpdracht}
          rondAf={rondHoleAf}
          afrondArm={afrondArm}
          kiesFoto={kiesFoto}
          fotoBezig={fotoBezig}
          netAfgerond={netAfgerond === null ? null : holes.find((h) => h.id === netAfgerond) ?? null}
          fotoAantal={
            server.album.filter((f) => f.hole_id === huidigeHole.id).length +
            leesWachtrij(token).filter(
              (op) => op.type === "foto" && op.hole_id === huidigeHole.id
            ).length
          }
        />
      ) : (
        <div className="paneel">
          <p className="zacht">
            De organisator heeft nog geen holes ingesteld. Vraag het even na!
          </p>
        </div>
      )}
    </main>
  );
}

// Join ------------------------------------------------------------------------
function JoinScherm({
  token,
  teamNaam,
  naJoin,
}: {
  token: string;
  teamNaam: string;
  naJoin: () => void;
}) {
  const [namen, setNamen] = useState<string[]>(["", ""]);
  const [akkoord, setAkkoord] = useState(false);
  const [fout, setFout] = useState<string | null>(null);
  const [bezig, setBezig] = useState(false);

  async function join(e: React.FormEvent) {
    e.preventDefault();
    const ingevuld = namen.map((n) => n.trim()).filter(Boolean);
    if (ingevuld.length === 0) {
      setFout("Vul minstens één speler in.");
      return;
    }
    if (!akkoord) {
      setFout("Bevestig eerst de zin over foto's.");
      return;
    }
    setBezig(true);
    setFout(null);
    try {
      const res = await fetch(`/api/team/${token}/spelers`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ namen: ingevuld }),
      });
      if (!res.ok) {
        const data = await res.json().catch(() => ({}));
        throw new Error(data.error ?? "Opslaan mislukt");
      }
      naJoin();
    } catch (err) {
      setFout(
        err instanceof Error && err.message !== "Failed to fetch"
          ? err.message
          : "Geen verbinding. Probeer het opnieuw zodra je bereik hebt."
      );
      setBezig(false);
    }
  }

  return (
    <main className="container" style={{ maxWidth: 520 }}>
      <div className="paneel kolom">
        <h1>Team {teamNaam}</h1>
        <p className="zacht">
          Jij bent de scorekeeper. Vul de namen van je teamgenoten in (max 10).
        </p>
        <form onSubmit={join} className="kolom">
          {namen.map((naam, index) => (
            <input
              key={index}
              value={naam}
              placeholder={`Speler ${index + 1}`}
              onChange={(e) =>
                setNamen((huidig) => huidig.map((n, i) => (i === index ? e.target.value : n)))
              }
            />
          ))}
          {namen.length < 10 && (
            <button
              type="button"
              className="knop knop--secundair"
              onClick={() => setNamen((huidig) => [...huidig, ""])}
            >
              + Speler toevoegen
            </button>
          )}
          <label
            className="rij"
            style={{ color: "var(--tekst)", alignItems: "flex-start", flexWrap: "nowrap" }}
          >
            <input
              type="checkbox"
              checked={akkoord}
              onChange={(e) => setAkkoord(e.target.checked)}
              style={{ width: "auto", minHeight: 0, marginTop: 4 }}
            />
            <span style={{ fontSize: "0.9rem" }}>
              De organisator informeert deelnemers dat foto&apos;s binnen dit event
              gedeeld worden.
            </span>
          </label>
          {fout && <p className="fout">{fout}</p>}
          <button className="knop" type="submit" disabled={bezig}>
            {bezig ? "Bezig..." : "Start met spelen"}
          </button>
        </form>
      </div>
    </main>
  );
}

// Scorecard -------------------------------------------------------------------
function Scorecard({
  hole,
  holeNummer,
  aantalHoles,
  volgende,
  spelers,
  scoreVan,
  wijzigScore,
  opdrachtVoltooid,
  toggleOpdracht,
  rondAf,
  afrondArm,
  kiesFoto,
  fotoBezig,
  fotoAantal,
  netAfgerond,
}: {
  hole: Hole;
  holeNummer: number;
  aantalHoles: number;
  volgende: Hole | null;
  spelers: { id: string; naam: string }[];
  scoreVan: (holeId: string, spelerId: string) => number;
  wijzigScore: (holeId: string, spelerId: string, delta: number) => void;
  opdrachtVoltooid: boolean;
  toggleOpdracht: (holeId: string, voltooid: boolean) => void;
  rondAf: (hole: Hole) => void;
  afrondArm: boolean;
  kiesFoto: (hole: Hole, bestand: File) => void;
  fotoBezig: boolean;
  fotoAantal: number;
  netAfgerond: Hole | null;
}) {
  const fotoInput = useRef<HTMLInputElement>(null);
  const teamTotaal = spelers.reduce((sum, s) => sum + scoreVan(hole.id, s.id), 0);

  return (
    <div className="kolom">
      {netAfgerond && netAfgerond.id !== hole.id && (
        <div
          className="paneel"
          style={{ borderColor: "var(--groen)", background: "rgba(46, 204, 113, 0.08)" }}
        >
          <strong>Hole afgerond! 🍻</strong>
          <p className="zacht">
            Op naar de volgende kroeg: <strong>{hole.kroegnaam}</strong>
          </p>
        </div>
      )}

      <div className="paneel">
        <div className="rij" style={{ justifyContent: "space-between" }}>
          <div>
            <span className="zacht" style={{ fontSize: "0.8rem" }}>
              Hole {holeNummer} van {aantalHoles}
            </span>
            <h1>{hole.kroegnaam}</h1>
            <p className="zacht">{hole.drankje}</p>
          </div>
          <span
            className="badge"
            style={{ fontSize: "1rem", padding: "0.4rem 0.9rem", alignSelf: "flex-start" }}
          >
            Par {hole.par}
          </span>
        </div>
      </div>

      <div className="paneel">
        {spelers.map((speler) => {
          const slagen = scoreVan(hole.id, speler.id);
          const kleur = scoreKleur(slagen, hole.par);
          return (
            <div key={speler.id} className="speler-rij">
              <span className="speler-naam">{speler.naam}</span>
              <button
                className="telknop"
                onClick={() => wijzigScore(hole.id, speler.id, -1)}
                disabled={slagen <= 0}
                aria-label={`Minder slagen voor ${speler.naam}`}
              >
                −
              </button>
              <span className={`score-cijfer score-${kleur}`}>{slagen}</span>
              <button
                className="telknop"
                onClick={() => wijzigScore(hole.id, speler.id, 1)}
                disabled={slagen >= 9}
                aria-label={`Meer slagen voor ${speler.naam}`}
              >
                +
              </button>
            </div>
          );
        })}
        <div className="rij" style={{ justifyContent: "space-between", paddingTop: "0.6rem" }}>
          <span className="zacht">Teamtotaal deze hole</span>
          <strong style={{ fontSize: "1.3rem" }}>{teamTotaal}</strong>
        </div>
      </div>

      {hole.opdracht_tekst && (
        <div className="paneel kolom">
          <div className="rij" style={{ justifyContent: "space-between" }}>
            <h2>Opdracht</h2>
            {hole.bonuspunten ? (
              <span className="badge">-{hole.bonuspunten} bonuspunten</span>
            ) : null}
          </div>
          <p>{hole.opdracht_tekst}</p>
          <label className="rij" style={{ color: "var(--tekst)" }}>
            <input
              type="checkbox"
              checked={opdrachtVoltooid}
              onChange={(e) => toggleOpdracht(hole.id, e.target.checked)}
              style={{ width: "auto", minHeight: 0 }}
            />
            Opdracht voltooid
          </label>
          <input
            ref={fotoInput}
            type="file"
            accept="image/*"
            capture="environment"
            style={{ display: "none" }}
            onChange={(e) => {
              const bestand = e.target.files?.[0];
              if (bestand) kiesFoto(hole, bestand);
              e.target.value = "";
            }}
          />
          <button
            className="knop knop--secundair"
            style={{ minHeight: 56 }}
            disabled={fotoBezig}
            onClick={() => fotoInput.current?.click()}
          >
            📷 {fotoBezig ? "Verwerken..." : "Fotobewijs maken"}
            {fotoAantal > 0 ? ` (${fotoAantal})` : ""}
          </button>
          <p className="zacht" style={{ fontSize: "0.8rem" }}>
            Opdracht voltooid + foto = bonuspunten voor het team. Uploads gebeuren op
            de achtergrond.
          </p>
        </div>
      )}

      <button
        className={afrondArm ? "knop knop--gevaar" : "knop"}
        style={{ minHeight: 60, fontSize: "1.1rem" }}
        onClick={() => rondAf(hole)}
      >
        {afrondArm ? "Zeker weten? Tik nogmaals om af te ronden" : "Hole afronden"}
      </button>
      <p className="zacht" style={{ fontSize: "0.8rem", textAlign: "center" }}>
        Na het afronden staat de score vast; alleen de organisator kan nog corrigeren.
        {volgende ? ` Hierna: ${volgende.kroegnaam}.` : " Dit is de laatste hole!"}
      </p>
    </div>
  );
}

// Ranglijst -------------------------------------------------------------------
function Ranglijst({
  stand,
  eigenTeamId,
}: {
  stand: ServerState["stand"];
  eigenTeamId: string;
}) {
  return (
    <div className="paneel">
      <h2>Ranglijst</h2>
      <table style={{ marginTop: "0.5rem" }}>
        <thead>
          <tr>
            <th>#</th>
            <th>Team</th>
            <th>Hole</th>
            <th>Netto</th>
          </tr>
        </thead>
        <tbody>
          {stand.map((team) => (
            <tr
              key={team.team_id}
              style={team.team_id === eigenTeamId ? { background: "var(--paneel-licht)" } : undefined}
            >
              <td>{team.positie}</td>
              <td>
                {team.team_naam}
                {team.team_id === eigenTeamId ? " (jij)" : ""}
              </td>
              <td>{team.huidige_hole_volgorde ?? "Klaar"}</td>
              <td>{team.netto}</td>
            </tr>
          ))}
        </tbody>
      </table>
      <p className="zacht" style={{ fontSize: "0.8rem", marginTop: "0.5rem" }}>
        Alleen-lezen; de stand ververst vanzelf.
      </p>
    </div>
  );
}

// Eindstand -------------------------------------------------------------------
function Eindstand({ server }: { server: ServerState }) {
  return (
    <div className="kolom">
      <div
        className="paneel"
        style={{ borderColor: "var(--accent)", textAlign: "center" }}
      >
        <h1>🏁 Jullie zijn klaar!</h1>
        <p className="zacht">Bekijk hieronder de eindstand en jullie foto&apos;s.</p>
      </div>
      <Ranglijst stand={server.stand} eigenTeamId={server.team.id} />
      <div className="paneel">
        <h2>Fotoalbum van jullie team</h2>
        {server.album.length === 0 ? (
          <p className="zacht" style={{ marginTop: "0.5rem" }}>
            Geen foto&apos;s gemaakt (of ze staan nog in de uploadwachtrij).
          </p>
        ) : (
          <div className="foto-raster" style={{ marginTop: "0.75rem" }}>
            {server.album.map((foto) => (
              // eslint-disable-next-line @next/next/no-img-element
              <img key={foto.id} src={foto.url} alt="Teamfoto" />
            ))}
          </div>
        )}
      </div>
    </div>
  );
}
