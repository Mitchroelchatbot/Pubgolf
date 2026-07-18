"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";
import { createSupabaseBrowserClient } from "@/lib/supabase/client";

export default function LoginPagina() {
  const router = useRouter();
  const [email, setEmail] = useState("");
  const [wachtwoord, setWachtwoord] = useState("");
  const [fout, setFout] = useState<string | null>(null);
  const [bezig, setBezig] = useState(false);

  async function inloggen(e: React.FormEvent) {
    e.preventDefault();
    setBezig(true);
    setFout(null);
    const supabase = createSupabaseBrowserClient();
    const { error } = await supabase.auth.signInWithPassword({
      email,
      password: wachtwoord,
    });
    if (error) {
      setFout("Inloggen mislukt. Controleer je e-mailadres en wachtwoord.");
      setBezig(false);
      return;
    }
    router.push("/tochten");
    router.refresh();
  }

  return (
    <main className="container" style={{ maxWidth: 420, paddingTop: "10vh" }}>
      <div className="paneel kolom">
        <h1>Pubgolf</h1>
        <p className="zacht">Log in als organisator.</p>
        <form onSubmit={inloggen} className="kolom">
          <div>
            <label htmlFor="email">E-mailadres</label>
            <input
              id="email"
              type="email"
              value={email}
              onChange={(e) => setEmail(e.target.value)}
              required
              autoComplete="email"
            />
          </div>
          <div>
            <label htmlFor="wachtwoord">Wachtwoord</label>
            <input
              id="wachtwoord"
              type="password"
              value={wachtwoord}
              onChange={(e) => setWachtwoord(e.target.value)}
              required
              autoComplete="current-password"
            />
          </div>
          {fout && <p className="fout">{fout}</p>}
          <button className="knop" type="submit" disabled={bezig}>
            {bezig ? "Bezig..." : "Inloggen"}
          </button>
        </form>
      </div>
    </main>
  );
}
