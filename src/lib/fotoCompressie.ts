"use client";

/**
 * Comprimeert een foto client-side vóór upload:
 * max ~1600 px breed, JPEG ~80%. Geeft een data-URL terug zodat de foto ook
 * in de offline-wachtrij (localStorage) kan worden bewaard.
 */
export async function comprimeerFoto(bestand: File): Promise<string> {
  const bitmap = await createImageBitmap(bestand);
  const maxBreedte = 1600;
  const schaal = Math.min(1, maxBreedte / bitmap.width);
  const breedte = Math.round(bitmap.width * schaal);
  const hoogte = Math.round(bitmap.height * schaal);

  const canvas = document.createElement("canvas");
  canvas.width = breedte;
  canvas.height = hoogte;
  const ctx = canvas.getContext("2d");
  if (!ctx) throw new Error("Canvas niet beschikbaar");
  ctx.drawImage(bitmap, 0, 0, breedte, hoogte);
  bitmap.close();

  return canvas.toDataURL("image/jpeg", 0.8);
}
