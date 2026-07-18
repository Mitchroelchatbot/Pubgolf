import { NextResponse } from "next/server";
import { createAdminClient } from "@/lib/supabase/admin";
import type { Foto } from "@/lib/types";

export const dynamic = "force-dynamic";
export const maxDuration = 60;

/**
 * Verwijdert foto's 30 dagen na upload (verloopt_op), inclusief het
 * storage-object. Aangeroepen door Vercel Cron (zie vercel.json).
 */
export async function GET(request: Request) {
  const auth = request.headers.get("authorization");
  if (auth !== `Bearer ${process.env.CRON_SECRET}`) {
    return NextResponse.json({ error: "Geen toegang" }, { status: 401 });
  }

  const supabase = createAdminClient();
  const { data: verlopen } = await supabase
    .from("fotos")
    .select("*")
    .lt("verloopt_op", new Date().toISOString())
    .limit(500);

  const fotos = (verlopen ?? []) as Foto[];
  if (fotos.length > 0) {
    await supabase.storage.from("fotos").remove(fotos.map((f) => f.storage_pad));
    await supabase
      .from("fotos")
      .delete()
      .in("id", fotos.map((f) => f.id));
  }

  return NextResponse.json({ verwijderd: fotos.length });
}
