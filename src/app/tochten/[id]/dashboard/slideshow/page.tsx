import Slideshow from "./Slideshow";

export const dynamic = "force-dynamic";

export default async function SlideshowPagina({
  params,
}: {
  params: Promise<{ id: string }>;
}) {
  const { id } = await params;
  return <Slideshow tochtId={id} />;
}
