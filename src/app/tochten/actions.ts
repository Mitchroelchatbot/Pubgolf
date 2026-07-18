"use server";

import { revalidatePath } from "next/cache";
import { redirect } from "next/navigation";
import { createAdminClient } from "@/lib/supabase/admin";
import { getOrganisator } from "@/lib/supabase/server";
import { eisEigenTocht } from "@/lib/server/organisator";
import type { TochtStatus } from "@/lib/types";

export async function maakTocht(formData: FormData) {
  const user = await getOrganisator();
  if (!user) redirect("/login");

  const naam = String(formData.get("naam") ?? "").trim();
  const datum = String(formData.get("datum") ?? "");
  const aantalDeelnemers = Number(formData.get("aantal_deelnemers"));
  if (!naam || !datum || !Number.isInteger(aantalDeelnemers) || aantalDeelnemers < 1) {
    throw new Error("Naam, datum en aantal deelnemers zijn verplicht.");
  }

  const supabase = createAdminClient();
  const { data, error } = await supabase
    .from("tochten")
    .insert({
      organisator_id: user.id,
      naam,
      datum,
      aantal_deelnemers: aantalDeelnemers,
    })
    .select("id")
    .single();
  if (error) throw new Error("Tocht aanmaken mislukt.");
  redirect(`/tochten/${data.id}/holes`);
}

export async function zetTochtStatus(tochtId: string, status: TochtStatus) {
  const toegang = await eisEigenTocht(tochtId);
  if (!toegang) throw new Error("Geen toegang.");
  const supabase = createAdminClient();
  await supabase.from("tochten").update({ status }).eq("id", tochtId);
  revalidatePath(`/tochten/${tochtId}`, "layout");
}

export interface HoleInvoer {
  id?: string;
  kroegnaam: string;
  drankje: string;
  par: number;
  opdracht_tekst: string | null;
  bonuspunten: number | null;
}

/** Slaat de volledige hole-lijst op in de opgegeven volgorde. */
export async function bewaarHoles(tochtId: string, holes: HoleInvoer[]) {
  const toegang = await eisEigenTocht(tochtId);
  if (!toegang) throw new Error("Geen toegang.");
  const supabase = createAdminClient();

  const { data: bestaand } = await supabase
    .from("holes")
    .select("id")
    .eq("tocht_id", tochtId);
  const nieuweIds = new Set(holes.filter((h) => h.id).map((h) => h.id));
  const teVerwijderen = (bestaand ?? []).filter((h) => !nieuweIds.has(h.id));
  if (teVerwijderen.length > 0) {
    await supabase
      .from("holes")
      .delete()
      .in("id", teVerwijderen.map((h) => h.id));
  }

  // Twee passes om unieke (tocht_id, volgorde) niet te schenden bij herordenen.
  for (const [index, hole] of holes.entries()) {
    if (hole.id) {
      await supabase.from("holes").update({ volgorde: -(index + 1) }).eq("id", hole.id);
    }
  }
  for (const [index, hole] of holes.entries()) {
    const rij = {
      tocht_id: tochtId,
      volgorde: index + 1,
      kroegnaam: hole.kroegnaam.trim(),
      drankje: hole.drankje.trim(),
      par: hole.par,
      opdracht_tekst: hole.opdracht_tekst?.trim() || null,
      bonuspunten: hole.opdracht_tekst?.trim() ? hole.bonuspunten : null,
    };
    if (hole.id) {
      await supabase.from("holes").update(rij).eq("id", hole.id);
    } else {
      await supabase.from("holes").insert(rij);
    }
  }
  revalidatePath(`/tochten/${tochtId}/holes`);
}

export async function maakTeam(tochtId: string, naam: string) {
  const toegang = await eisEigenTocht(tochtId);
  if (!toegang) throw new Error("Geen toegang.");
  if (!naam.trim()) throw new Error("Teamnaam is verplicht.");
  const supabase = createAdminClient();
  // Extra teams mogen altijd, ook tijdens de avond (nooit blokkeren).
  const { error } = await supabase
    .from("teams")
    .insert({ tocht_id: tochtId, naam: naam.trim() });
  if (error) throw new Error("Team aanmaken mislukt.");
  revalidatePath(`/tochten/${tochtId}/teams`);
}

export async function verwijderTeam(tochtId: string, teamId: string) {
  const toegang = await eisEigenTocht(tochtId);
  if (!toegang) throw new Error("Geen toegang.");
  const supabase = createAdminClient();
  await supabase.from("teams").delete().eq("id", teamId).eq("tocht_id", tochtId);
  revalidatePath(`/tochten/${tochtId}/teams`);
}
