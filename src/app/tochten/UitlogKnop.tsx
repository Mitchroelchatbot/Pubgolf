"use client";

import { useRouter } from "next/navigation";
import { createSupabaseBrowserClient } from "@/lib/supabase/client";

export default function UitlogKnop() {
  const router = useRouter();
  async function uitloggen() {
    const supabase = createSupabaseBrowserClient();
    await supabase.auth.signOut();
    router.push("/login");
    router.refresh();
  }
  return (
    <button className="knop knop--secundair" onClick={uitloggen}>
      Uitloggen
    </button>
  );
}
