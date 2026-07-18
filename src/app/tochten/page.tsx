import Link from "next/link";
import { createAdminClient } from "@/lib/supabase/admin";
import { getOrganisator } from "@/lib/supabase/server";
import { maakTocht } from "./actions";
import type { Tocht } from "@/lib/types";
import UitlogKnop from "./UitlogKnop";

export const dynamic = "force-dynamic";

const statusLabels: Record<string, string> = {
  concept: "Concept",
  actief: "Actief",
  afgerond: "Afgerond",
};

export default async function TochtenPagina() {
  const user = await getOrganisator();
  const supabase = createAdminClient();
  const { data: tochten } = await supabase
    .from("tochten")
    .select("*")
    .eq("organisator_id", user!.id)
    .order("datum", { ascending: false });

  return (
    <main className="container kolom">
      <div className="rij" style={{ justifyContent: "space-between" }}>
        <h1>Mijn tochten</h1>
        <UitlogKnop />
      </div>

      <div className="paneel">
        <h2>Nieuwe tocht</h2>
        <form action={maakTocht} className="rij" style={{ alignItems: "flex-end", marginTop: "0.75rem" }}>
          <div style={{ flex: 2, minWidth: 180 }}>
            <label htmlFor="naam">Naam</label>
            <input id="naam" name="naam" required placeholder="Bijv. Vrijgezellenfeest Tim" />
          </div>
          <div style={{ flex: 1, minWidth: 140 }}>
            <label htmlFor="datum">Datum</label>
            <input id="datum" name="datum" type="date" required />
          </div>
          <div style={{ flex: 1, minWidth: 140 }}>
            <label htmlFor="aantal_deelnemers">Aantal deelnemers</label>
            <input
              id="aantal_deelnemers"
              name="aantal_deelnemers"
              type="number"
              min={1}
              required
            />
          </div>
          <button className="knop" type="submit">Aanmaken</button>
        </form>
        <p className="zacht" style={{ marginTop: "0.5rem", fontSize: "0.85rem" }}>
          Het aantal deelnemers is verplicht en vormt de factuurbasis.
        </p>
      </div>

      <div className="paneel">
        <h2>Overzicht</h2>
        {(tochten ?? []).length === 0 ? (
          <p className="zacht" style={{ marginTop: "0.5rem" }}>Nog geen tochten.</p>
        ) : (
          <table style={{ marginTop: "0.5rem" }}>
            <thead>
              <tr>
                <th>Naam</th>
                <th>Datum</th>
                <th>Deelnemers</th>
                <th>Status</th>
              </tr>
            </thead>
            <tbody>
              {(tochten as Tocht[]).map((tocht) => (
                <tr key={tocht.id}>
                  <td>
                    <Link href={`/tochten/${tocht.id}/dashboard`}>{tocht.naam}</Link>
                  </td>
                  <td>{tocht.datum}</td>
                  <td>{tocht.aantal_deelnemers}</td>
                  <td>
                    <span className="badge">{statusLabels[tocht.status]}</span>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        )}
      </div>
    </main>
  );
}
