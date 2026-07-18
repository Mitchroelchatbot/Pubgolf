import ScorekeeperApp from "./ScorekeeperApp";

export const dynamic = "force-dynamic";

export default async function TeamPagina({
  params,
}: {
  params: Promise<{ token: string }>;
}) {
  const { token } = await params;
  return <ScorekeeperApp token={token} />;
}
