import JSZip from "jszip";
import { createAdminClient } from "@/lib/supabase/admin";
import { eisEigenTocht } from "@/lib/server/organisator";
import { laadStandData } from "@/lib/server/data";

export const dynamic = "force-dynamic";
export const maxDuration = 60;

function veiligeNaam(naam: string): string {
  return naam.replace(/[^\w-]+/g, "_");
}

/** Zip-download van alle foto's van de tocht, gesorteerd per team en hole. */
export async function GET(
  _request: Request,
  { params }: { params: Promise<{ id: string }> }
) {
  const { id } = await params;
  const toegang = await eisEigenTocht(id);
  if (!toegang) return new Response("Geen toegang", { status: 403 });

  const data = await laadStandData(id);
  if (!data) return new Response("Niet gevonden", { status: 404 });

  const supabase = createAdminClient();
  const zip = new JSZip();
  const teamNaam = new Map(data.teams.map((t) => [t.id, t.naam]));
  const holeInfo = new Map(data.holes.map((h) => [h.id, h]));

  const teller = new Map<string, number>();
  for (const foto of data.fotos) {
    const { data: bestand } = await supabase.storage
      .from("fotos")
      .download(foto.storage_pad);
    if (!bestand) continue;
    const hole = holeInfo.get(foto.hole_id);
    const map = `${veiligeNaam(teamNaam.get(foto.team_id) ?? "team")}/hole-${
      hole?.volgorde ?? 0
    }-${veiligeNaam(hole?.kroegnaam ?? "kroeg")}`;
    const nummer = (teller.get(map) ?? 0) + 1;
    teller.set(map, nummer);
    zip.file(`${map}/foto-${nummer}.jpg`, await bestand.arrayBuffer());
  }

  const inhoud = await zip.generateAsync({ type: "uint8array" });
  const bestandsnaam = `pubgolf-${veiligeNaam(data.tocht.naam)}-fotos.zip`;
  return new Response(Buffer.from(inhoud), {
    headers: {
      "Content-Type": "application/zip",
      "Content-Disposition": `attachment; filename="${bestandsnaam}"`,
    },
  });
}
