/** A picture small enough to keep in the browser and to load fast on a phone */
export async function smallPicture(file: Blob, longest: number): Promise<string> {
  const img = await createImageBitmap(file), scale = Math.min(1, longest / Math.max(img.width, img.height));
  const c = document.createElement('canvas'); c.width = Math.max(1, Math.round(img.width * scale)); c.height = Math.max(1, Math.round(img.height * scale));
  const g = c.getContext('2d')!;
  g.imageSmoothingQuality = 'high'; g.drawImage(img, 0, 0, c.width, c.height); img.close();
  const webp = c.toDataURL('image/webp', 0.84);
  // Safari cannot write WebP and hands back a large PNG instead
  if (webp.startsWith('data:image/webp')) return webp;
  g.globalCompositeOperation = 'destination-over'; g.fillStyle = '#fff'; g.fillRect(0, 0, c.width, c.height);
  return c.toDataURL('image/jpeg', 0.86);
}
