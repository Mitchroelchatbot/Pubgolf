"use client";

import { useCallback, useEffect, useRef, useState } from "react";
import Link from "next/link";

interface FotoFeedItem {
  id: string;
  team_naam: string;
  kroegnaam: string;
  url: string;
}

const WISSEL_MS = 6_000;
const POLL_MS = 30_000;

export default function Slideshow({ tochtId }: { tochtId: string }) {
  const [fotos, setFotos] = useState<FotoFeedItem[]>([]);
  const [index, setIndex] = useState(0);
  const containerRef = useRef<HTMLDivElement>(null);

  const laad = useCallback(async () => {
    try {
      const res = await fetch(`/api/tochten/${tochtId}/stand`, { cache: "no-store" });
      if (!res.ok) return;
      const data = await res.json();
      setFotos(data.fotos ?? []);
    } catch {
      // stil: volgende poll probeert opnieuw
    }
  }, [tochtId]);

  useEffect(() => {
    laad();
    const poll = setInterval(laad, POLL_MS);
    return () => clearInterval(poll);
  }, [laad]);

  useEffect(() => {
    if (fotos.length === 0) return;
    const timer = setInterval(() => {
      setIndex((huidig) => (huidig + 1) % fotos.length);
    }, WISSEL_MS);
    return () => clearInterval(timer);
  }, [fotos.length]);

  function volledigScherm() {
    containerRef.current?.requestFullscreen?.();
  }

  const foto = fotos.length > 0 ? fotos[index % fotos.length] : null;

  return (
    <div
      ref={containerRef}
      style={{
        position: "fixed",
        inset: 0,
        background: "#000",
        display: "flex",
        alignItems: "center",
        justifyContent: "center",
        zIndex: 50,
      }}
    >
      {foto ? (
        <>
          {/* eslint-disable-next-line @next/next/no-img-element */}
          <img
            key={foto.id}
            src={foto.url}
            alt={`${foto.team_naam} bij ${foto.kroegnaam}`}
            style={{ maxWidth: "100%", maxHeight: "100%", objectFit: "contain" }}
          />
          <div
            style={{
              position: "absolute",
              bottom: 24,
              left: 24,
              background: "rgba(0,0,0,0.65)",
              padding: "0.5rem 1rem",
              borderRadius: 10,
              fontSize: "1.2rem",
            }}
          >
            {foto.team_naam} · {foto.kroegnaam}
          </div>
        </>
      ) : (
        <p className="zacht">Nog geen foto&apos;s om te tonen.</p>
      )}
      <div style={{ position: "absolute", top: 16, right: 16 }} className="rij">
        <button className="knop knop--secundair" onClick={volledigScherm}>
          Volledig scherm
        </button>
        <Link className="knop knop--secundair" href={`/tochten/${tochtId}/dashboard`}>
          Terug
        </Link>
      </div>
    </div>
  );
}
