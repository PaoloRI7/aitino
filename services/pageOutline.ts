import type { Point } from "../types";

// Cerca una superficie chiara connessa su una miniatura, non sul fotogramma HD.
// Le coordinate normalizzate restano valide dopo il ridimensionamento della foto.
export function pageOutline(
  source: CanvasImageSource,
  width: number,
  height: number,
  canvas = document.createElement("canvas"),
): Point[] | null {
  const scale = 256 / Math.max(width, height);
  const w = Math.round(width * scale),
    h = Math.round(height * scale);
  if (w < 8 || h < 8) return null;
  if (canvas.width !== w || canvas.height !== h) {
    canvas.width = w;
    canvas.height = h;
  }
  const ctx = canvas.getContext("2d", { willReadFrequently: true });
  if (!ctx) return null;
  ctx.drawImage(source, 0, 0, w, h);
  const rgba = ctx.getImageData(0, 0, w, h).data;
  const n = w * h,
    gray = new Uint8Array(n),
    hist = new Uint32Array(256);
  let sum = 0;
  for (let i = 0; i < n; i++) {
    const j = i * 4,
      v = (rgba[j] * 77 + rgba[j + 1] * 150 + rgba[j + 2] * 29) >> 8;
    gray[i] = v;
    hist[v]++;
    sum += v;
  }
  let threshold = 0,
    best = 0,
    count = 0,
    subtotal = 0;
  for (let v = 0; v < 255; v++) {
    count += hist[v];
    subtotal += hist[v] * v;
    if (!count || count === n) continue;
    const contrast = subtotal / count - (sum - subtotal) / (n - count);
    const merit = (count / n) * (1 - count / n) * contrast * contrast;
    if (merit > best) {
      threshold = v;
      best = merit;
    }
  }
  if (best < 60) return null;
  const queue = new Int32Array(n);
  let largest = n * 0.12,
    outline: Point[] | null = null;
  for (let seed = 0; seed < n; seed++) {
    if (gray[seed] <= threshold) continue;
    let tail = 1;
    queue[0] = seed;
    gray[seed] = 0;
    let tl = seed,
      tr = seed,
      br = seed,
      bl = seed;
    let minSum = Infinity,
      maxSum = -Infinity,
      minDiff = Infinity,
      maxDiff = -Infinity,
      border = 0;
    const visit = (i: number) => {
      if (gray[i] > threshold) {
        gray[i] = 0;
        queue[tail++] = i;
      }
    };
    for (let head = 0; head < tail; head++) {
      const i = queue[head],
        x = i % w,
        y = Math.floor(i / w);
      if (!x || !y || x === w - 1 || y === h - 1) border++;
      if (x + y < minSum) {
        minSum = x + y;
        tl = i;
      }
      if (x + y > maxSum) {
        maxSum = x + y;
        br = i;
      }
      if (x - y < minDiff) {
        minDiff = x - y;
        bl = i;
      }
      if (x - y > maxDiff) {
        maxDiff = x - y;
        tr = i;
      }
      if (x) visit(i - 1);
      if (x + 1 < w) visit(i + 1);
      if (y) visit(i - w);
      if (y + 1 < h) visit(i + w);
    }
    if (tail <= largest || border > (w + h) * 0.25) continue;
    const pts = [tl, tr, br, bl].map((i) => ({
      x: (i % w) / (w - 1),
      y: Math.floor(i / w) / (h - 1),
    }));
    const area =
      pts.reduce((a, p, k) => {
        const q = pts[(k + 1) % 4];
        return a + p.x * q.y - q.x * p.y;
      }, 0) / 2;
    if (
      area < 0.14 ||
      area > 0.96 ||
      tail / n < area * 0.58 ||
      tail / n > area * 1.2 ||
      new Set([tl, tr, br, bl]).size !== 4
    )
      continue;
    outline = pts;
    largest = tail;
  }
  return outline;
}
