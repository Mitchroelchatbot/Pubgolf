export const dynamic = "force-dynamic";

export default async function ExportPagina({
  params,
}: {
  params: Promise<{ id: string }>;
}) {
  const { id } = await params;
  return (
    <div className="kolom">
      <div className="paneel kolom">
        <h2>Eindstand (CSV)</h2>
        <p className="zacht">
          Teams met eindstand en factuurbasis. Teams zonder afgeronde holes staan erin
          gemarkeerd als niet-gefactureerd.
        </p>
        <div>
          <a className="knop" href={`/api/tochten/${id}/export/csv`} download>
            Download CSV
          </a>
        </div>
      </div>
      <div className="paneel kolom">
        <h2>Alle foto&apos;s (zip)</h2>
        <p className="zacht">
          Alle foto&apos;s van deze tocht, gesorteerd per team en hole. Foto&apos;s
          worden 30 dagen na upload automatisch verwijderd; download op tijd.
        </p>
        <div>
          <a className="knop" href={`/api/tochten/${id}/export/fotos`} download>
            Download zip
          </a>
        </div>
      </div>
    </div>
  );
}
