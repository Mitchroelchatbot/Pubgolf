"use client";

import { useState, useTransition } from "react";
import { bewaarHoles, type HoleInvoer } from "../../actions";
import type { Hole } from "@/lib/types";

interface HoleRij extends HoleInvoer {
  sleutel: string; // stabiele React-key, ook voor nieuwe holes zonder id
}

let volgendeSleutel = 0;
function nieuweSleutel() {
  return `nieuw-${volgendeSleutel++}`;
}

export default function HolesEditor({
  tochtId,
  initieleHoles,
}: {
  tochtId: string;
  initieleHoles: Hole[];
}) {
  const [holes, setHoles] = useState<HoleRij[]>(
    initieleHoles.map((h) => ({
      sleutel: h.id,
      id: h.id,
      kroegnaam: h.kroegnaam,
      drankje: h.drankje,
      par: h.par,
      opdracht_tekst: h.opdracht_tekst,
      bonuspunten: h.bonuspunten,
    }))
  );
  const [sleepIndex, setSleepIndex] = useState<number | null>(null);
  const [melding, setMelding] = useState<string | null>(null);
  const [bezig, startTransition] = useTransition();

  function wijzig(index: number, deel: Partial<HoleRij>) {
    setHoles((huidig) => huidig.map((h, i) => (i === index ? { ...h, ...deel } : h)));
  }

  function voegToe() {
    setHoles((huidig) => [
      ...huidig,
      {
        sleutel: nieuweSleutel(),
        kroegnaam: "",
        drankje: "",
        par: 3,
        opdracht_tekst: null,
        bonuspunten: null,
      },
    ]);
  }

  function verwijder(index: number) {
    setHoles((huidig) => huidig.filter((_, i) => i !== index));
  }

  function verplaats(van: number, naar: number) {
    if (naar < 0 || naar >= holes.length) return;
    setHoles((huidig) => {
      const kopie = [...huidig];
      const [item] = kopie.splice(van, 1);
      kopie.splice(naar, 0, item);
      return kopie;
    });
  }

  function opslaan() {
    setMelding(null);
    const onvolledig = holes.some((h) => !h.kroegnaam.trim() || !h.drankje.trim());
    if (onvolledig) {
      setMelding("Elke hole heeft een kroegnaam en een drankje nodig.");
      return;
    }
    startTransition(async () => {
      try {
        await bewaarHoles(
          tochtId,
          holes.map(({ sleutel: _sleutel, ...rest }) => rest)
        );
        setMelding("Opgeslagen.");
      } catch {
        setMelding("Opslaan mislukt, probeer opnieuw.");
      }
    });
  }

  return (
    <div className="kolom">
      <div className="rij" style={{ justifyContent: "space-between" }}>
        <p className="zacht">
          Elke hole is een herbruikbaar blok: kroeg, drankje, par en optioneel een
          opdracht met bonuspunten. Sleep om de volgorde te wijzigen.
        </p>
      </div>

      {holes.map((hole, index) => (
        <div
          key={hole.sleutel}
          className="paneel"
          draggable
          onDragStart={() => setSleepIndex(index)}
          onDragOver={(e) => {
            e.preventDefault();
            if (sleepIndex !== null && sleepIndex !== index) {
              verplaats(sleepIndex, index);
              setSleepIndex(index);
            }
          }}
          onDragEnd={() => setSleepIndex(null)}
          style={{ cursor: "grab", opacity: sleepIndex === index ? 0.6 : 1 }}
        >
          <div className="rij" style={{ justifyContent: "space-between", marginBottom: "0.6rem" }}>
            <strong>Hole {index + 1}</strong>
            <div className="rij">
              <button
                className="knop knop--secundair"
                type="button"
                onClick={() => verplaats(index, index - 1)}
                aria-label="Omhoog"
              >
                ↑
              </button>
              <button
                className="knop knop--secundair"
                type="button"
                onClick={() => verplaats(index, index + 1)}
                aria-label="Omlaag"
              >
                ↓
              </button>
              <button
                className="knop knop--gevaar"
                type="button"
                onClick={() => verwijder(index)}
              >
                Verwijderen
              </button>
            </div>
          </div>
          <div className="rij" style={{ alignItems: "flex-end" }}>
            <div style={{ flex: 2, minWidth: 160 }}>
              <label>Kroeg</label>
              <input
                value={hole.kroegnaam}
                onChange={(e) => wijzig(index, { kroegnaam: e.target.value })}
                placeholder="Café De Zwaan"
              />
            </div>
            <div style={{ flex: 2, minWidth: 160 }}>
              <label>Drankje</label>
              <input
                value={hole.drankje}
                onChange={(e) => wijzig(index, { drankje: e.target.value })}
                placeholder="Bier (fluitje)"
              />
            </div>
            <div style={{ width: 90 }}>
              <label>Par</label>
              <input
                type="number"
                min={1}
                max={9}
                value={hole.par}
                onChange={(e) => wijzig(index, { par: Number(e.target.value) })}
              />
            </div>
          </div>
          <div className="rij" style={{ alignItems: "flex-end", marginTop: "0.6rem" }}>
            <div style={{ flex: 3, minWidth: 200 }}>
              <label>Opdracht (optioneel)</label>
              <input
                value={hole.opdracht_tekst ?? ""}
                onChange={(e) =>
                  wijzig(index, { opdracht_tekst: e.target.value || null })
                }
                placeholder="Bijv. maak een polonaise door de kroeg"
              />
            </div>
            <div style={{ width: 130 }}>
              <label>Bonuspunten</label>
              <input
                type="number"
                min={0}
                value={hole.bonuspunten ?? ""}
                disabled={!hole.opdracht_tekst}
                onChange={(e) =>
                  wijzig(index, {
                    bonuspunten: e.target.value === "" ? null : Number(e.target.value),
                  })
                }
              />
            </div>
          </div>
        </div>
      ))}

      <div className="rij">
        <button className="knop knop--secundair" type="button" onClick={voegToe}>
          + Hole toevoegen
        </button>
        <button className="knop" type="button" onClick={opslaan} disabled={bezig}>
          {bezig ? "Opslaan..." : "Opslaan"}
        </button>
        {melding && <span className="zacht">{melding}</span>}
      </div>
    </div>
  );
}
