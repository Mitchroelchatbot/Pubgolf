import Link from "next/link";
import { notFound } from "next/navigation";
import { eisEigenTocht } from "@/lib/server/organisator";
import TochtTabs from "./TochtTabs";
import StatusKnoppen from "./StatusKnoppen";

export const dynamic = "force-dynamic";

export default async function TochtLayout({
  children,
  params,
}: {
  children: React.ReactNode;
  params: Promise<{ id: string }>;
}) {
  const { id } = await params;
  const toegang = await eisEigenTocht(id);
  if (!toegang) notFound();
  const { tocht } = toegang;

  return (
    <main className="container">
      <div className="rij" style={{ justifyContent: "space-between" }}>
        <div>
          <p className="zacht" style={{ fontSize: "0.85rem" }}>
            <Link href="/tochten">← Alle tochten</Link>
          </p>
          <h1>{tocht.naam}</h1>
          <p className="zacht">
            {tocht.datum} · {tocht.aantal_deelnemers} deelnemers
          </p>
        </div>
        <StatusKnoppen tochtId={tocht.id} status={tocht.status} />
      </div>
      <TochtTabs tochtId={tocht.id} />
      {children}
    </main>
  );
}
