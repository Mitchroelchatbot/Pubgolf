"use client";

import { useTransition } from "react";
import { zetTochtStatus } from "../actions";
import type { TochtStatus } from "@/lib/types";

export default function StatusKnoppen({
  tochtId,
  status,
}: {
  tochtId: string;
  status: TochtStatus;
}) {
  const [bezig, startTransition] = useTransition();

  function zet(nieuw: TochtStatus) {
    startTransition(() => zetTochtStatus(tochtId, nieuw));
  }

  return (
    <div className="rij">
      <span className="badge">Status: {status}</span>
      {status === "concept" && (
        <button className="knop" disabled={bezig} onClick={() => zet("actief")}>
          Tocht starten
        </button>
      )}
      {status === "actief" && (
        <button className="knop knop--secundair" disabled={bezig} onClick={() => zet("afgerond")}>
          Tocht afronden
        </button>
      )}
      {status === "afgerond" && (
        <button className="knop knop--secundair" disabled={bezig} onClick={() => zet("actief")}>
          Heropenen
        </button>
      )}
    </div>
  );
}
