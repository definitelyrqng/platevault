/**
 * Shrinks a photo in the browser before it is uploaded: phone photos are 4-12 MB and 4000+ px wide, far more than the site ever shows.
 * Scaled to at most 2560 px on the long side and saved as JPEG, they are usually 0.5-1.5 MB, which uploads several times faster.
 * Starts as soon as the photo is picked (the result is remembered per file), so it is normally ready by the time "Upload" is pressed.
 * Falls back to the original file if the browser can't do it (the server still accepts up to 8 MB).
 */
const MAX_EDGE = 2560;
const SKIP_BELOW = 900 * 1024;      // already small: leave it alone
const SERVER_LIMIT = 8 * 1024 * 1024;

const cache = new WeakMap<File, Promise<File>>();

async function shrink(file: File): Promise<File> {
  if (typeof createImageBitmap !== "function" || typeof document === "undefined") return file;
  let bmp: ImageBitmap;
  try { bmp = await createImageBitmap(file, { imageOrientation: "from-image" }); } catch { return file; }
  try {
    const scale = Math.min(1, MAX_EDGE / Math.max(bmp.width, bmp.height));
    if (scale === 1 && file.size <= SKIP_BELOW && file.type === "image/jpeg") return file;
    const w = Math.max(1, Math.round(bmp.width * scale)), h = Math.max(1, Math.round(bmp.height * scale));
    const canvas = document.createElement("canvas");
    canvas.width = w; canvas.height = h;
    const ctx = canvas.getContext("2d");
    if (!ctx) return file;
    ctx.fillStyle = "#fff"; ctx.fillRect(0, 0, w, h);     // transparent PNGs become white instead of black
    ctx.drawImage(bmp, 0, 0, w, h);
    for (const q of [0.88, 0.8, 0.7, 0.6]) {
      const blob = await new Promise<Blob | null>((res) => canvas.toBlob(res, "image/jpeg", q));
      if (blob && blob.size <= SERVER_LIMIT) {
        if (blob.size >= file.size && file.size <= SERVER_LIMIT) return file;   // never make it bigger
        return new File([blob], file.name.replace(/\.[^.]+$/, "") + ".jpg", { type: "image/jpeg", lastModified: Date.now() });
      }
    }
    return file;
  } finally {
    bmp.close?.();
  }
}

export function prepareImage(file: File): Promise<File> {
  let p = cache.get(file);
  if (!p) { p = shrink(file).catch(() => file); cache.set(file, p); }
  return p;
}
