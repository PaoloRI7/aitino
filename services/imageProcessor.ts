// services/imageProcessor.ts
import type { Point } from "../types";

const distance = (a: Point, b: Point) => Math.hypot(a.x - b.x, a.y - b.y);

export function validCorners(points: Point[]) {
  return (
    points.length === 4 &&
    points.every((a, i) => {
      const b = points[(i + 1) % 4],
        c = points[(i + 2) % 4];
      return (
        distance(a, b) >= 2 &&
        (b.x - a.x) * (c.y - b.y) - (b.y - a.y) * (c.x - b.x) > 1
      );
    })
  );
}

export function processImageWithCorners(
  bitmap: ImageBitmap,
  points: Point[],
): string {
  if (!validCorners(points))
    throw new Error("Angoli incrociati o troppo vicini.");
  const [a, b, c, d] = points,
    sw = bitmap.width,
    sh = bitmap.height;
  const canvas = document.createElement("canvas");
  canvas.width = sw;
  canvas.height = sh;
  const ctx = canvas.getContext("2d")!;
  ctx.drawImage(bitmap, 0, 0);
  const src = ctx.getImageData(0, 0, sw, sh).data;
  const w = Math.round(Math.max(distance(a, b), distance(d, c)));
  const h = Math.round(Math.max(distance(a, d), distance(b, c)));
  canvas.width = w;
  canvas.height = h;
  const image = ctx.createImageData(w, h),
    dst = image.data;
  // Omografia inversa dal rettangolo di destinazione al quadrilatero della foto.
  const dx1 = b.x - c.x,
    dx2 = d.x - c.x,
    dx3 = a.x - b.x + c.x - d.x;
  const dy1 = b.y - c.y,
    dy2 = d.y - c.y,
    dy3 = a.y - b.y + c.y - d.y;
  const det = dx1 * dy2 - dx2 * dy1;
  const g = (dx3 * dy2 - dx2 * dy3) / det,
    k = (dx1 * dy3 - dx3 * dy1) / det;
  const ax = b.x - a.x + g * b.x,
    bx = d.x - a.x + k * d.x;
  const ay = b.y - a.y + g * b.y,
    by = d.y - a.y + k * d.y;
  for (let y = 0, out = 0; y < h; y++) {
    const v = y / (h - 1);
    for (let x = 0; x < w; x++, out += 4) {
      const u = x / (w - 1),
        z = 1 + g * u + k * v;
      const sx = Math.min(sw - 1, Math.max(0, (a.x + ax * u + bx * v) / z)),
        sy = Math.min(sh - 1, Math.max(0, (a.y + ay * u + by * v) / z));
      const ix = Math.floor(sx),
        iy = Math.floor(sy),
        fx = sx - ix,
        fy = sy - iy;
      const p = 4 * (iy * sw + ix),
        q = ix + 1 < sw ? p + 4 : p,
        row = iy + 1 < sh ? sw * 4 : 0;
      for (let ch = 0; ch < 3; ch++)
        dst[out + ch] =
          (1 - fy) * (src[p + ch] * (1 - fx) + src[q + ch] * fx) +
          fy * (src[p + row + ch] * (1 - fx) + src[q + row + ch] * fx);
      dst[out + 3] = 255;
    }
  }
  ctx.putImageData(image, 0, 0);
  return canvas.toDataURL("image/jpeg", 0.9);
}
