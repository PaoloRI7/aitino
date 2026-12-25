import { HERO, lanternBase, shapes, type Run } from "./libraryRun";

export const WIDTH = 720,
  HEIGHT = 306;
const floor = 246;
const palettes = [
  ["#102f43", "#428a87", "#a9d4ab", "#34605f"],
  ["#352a45", "#99574e", "#f4bb76", "#644451"],
  ["#191e48", "#5e6099", "#c3bded", "#403d69"],
];
type Brush = CanvasRenderingContext2D;
function star(c: Brush, x: number, y: number, r: number, color: string) {
  c.fillStyle = color;
  c.beginPath();
  for (let i = 0; i < 8; i++) {
    const a = (i * Math.PI) / 4,
      l = i % 2 ? r * 0.32 : r;
    c.lineTo(x + l * Math.cos(a), y + l * Math.sin(a));
  }
  c.closePath();
  c.fill();
}
function pile(c: Brush, x: number, h: number, w: number) {
  const covers = ["#f07154", "#f9bc65", "#539b95"];
  const count = Math.round(h / 14);
  for (let i = 0; i < count; i++) {
    const y = floor - ((i + 1) * h) / count,
      dx = x + (i % 2 ? 3 : -2);
    c.fillStyle = "#291f33";
    c.fillRect(dx - 1, y - 1, w + 2, h / count + 2);
    c.fillStyle = covers[i % 3];
    c.fillRect(dx, y, w, h / count - 1);
    c.fillStyle = "#ffe8b1";
    c.fillRect(dx + 7, y + 3, w - 9, h / count - 6);
    c.fillStyle = "#bb8c66";
    c.fillRect(dx + 11, y + 6, w - 15, 1);
    c.fillStyle = "#9d3b44";
    c.fillRect(dx + w - 14, y + 2, 4, 9);
  }
}

export function scenePainter(
  c: Brush,
  mascot: HTMLImageElement,
  reduced: boolean,
) {
  const skies = palettes.map((p) => {
    const grad = c.createLinearGradient(0, 0, 0, floor);
    grad.addColorStop(0, p[0]);
    grad.addColorStop(1, p[1]);
    return grad;
  });
  return (s: Run) => {
    const p = palettes[s.room],
      scroll = s.distance;
    c.fillStyle = skies[s.room];
    c.fillRect(0, 0, WIDTH, HEIGHT);
    for (let i = 0; i < 38; i++) {
      const x =
          ((i * 79.7 + 790 - ((reduced ? 0 : scroll * 0.045) % 790)) % 790) -
          20,
        y = 12 + ((i * 47) % 160);
      star(c, x, y, i % 6 === 0 ? 3 : 1.3, "#fbecd6aa");
    }
    // Astrolabio inciso dietro le arcate.
    c.save();
    c.translate(541, 87);
    c.strokeStyle = p[2];
    c.globalAlpha = 0.6;
    c.lineWidth = 1.4;
    for (const r of [36, 45, 49]) {
      c.beginPath();
      c.arc(0, 0, r, 0, Math.PI * 2);
      c.stroke();
    }
    if (!reduced) c.rotate(scroll * 0.0009);
    for (let i = 0; i < 12; i++) {
      c.rotate(Math.PI / 6);
      c.fillStyle = p[2];
      c.fillRect(41, -1, 7, 2);
    }
    c.beginPath();
    c.ellipse(0, 0, 53, 13, -0.5, 0, Math.PI * 2);
    c.stroke();
    star(c, 0, 0, 14, "#fff0b9");
    c.restore();
    for (let i = -1; i < 5; i++) {
      const x = i * 222 - ((reduced ? 0 : scroll * 0.2) % 222);
      c.strokeStyle = p[3];
      c.lineWidth = 14;
      c.beginPath();
      c.moveTo(x, 247);
      c.lineTo(x, 135);
      c.quadraticCurveTo(x, 83, x + 111, 49);
      c.quadraticCurveTo(x + 222, 83, x + 222, 135);
      c.lineTo(x + 222, 247);
      c.stroke();
      c.fillStyle = p[2] + "70";
      c.fillRect(x - 9, 133, 18, 4);
      for (let j = 0; j < 12; j++) {
        const h = 16 + ((j * 13) % 28);
        c.fillStyle = p[3];
        c.fillRect(x + j * 17 + 9, 229 - h, 11, h);
      }
      c.fillStyle = p[3];
      c.fillRect(x, 229, 222, 5);
    }
    c.fillStyle = "#233540";
    c.fillRect(0, floor, WIDTH, HEIGHT - floor);
    c.fillStyle = "#f2d49b";
    c.fillRect(0, floor, WIDTH, 5);
    c.fillStyle = "#bb996c";
    c.fillRect(0, floor + 6, WIDTH, 3);
    for (let x = -(scroll % 70); x < WIDTH; x += 70) {
      c.fillStyle = "#52646a";
      c.fillRect(x, floor + 10, 2, 19);
      c.fillRect(x + 34, floor + 31, 2, 26);
    }
    for (const g of s.gates) {
      const x = g.x - scroll,
        { w, h } = shapes[g.kind];
      if (x + w < 0 || x > WIDTH) continue;
      if (g.kind === "books" || g.kind === "tower") pile(c, x, h, w);
      else if (g.kind === "lantern") {
        const y = floor - lanternBase(g.x, s.time) - h,
          mid = x + w / 2;
        c.strokeStyle = "#ceb782";
        c.lineWidth = 2;
        c.beginPath();
        c.moveTo(mid, 0);
        c.lineTo(mid, y);
        c.stroke();
        c.fillStyle = "#332940";
        c.fillRect(x, y, w, 6);
        c.fillRect(x + 4, y + h - 6, w - 8, 6);
        c.fillStyle = "#ffab62";
        c.fillRect(x + 6, y + 6, w - 12, h - 12);
        c.fillStyle = "#73445a";
        c.fillRect(mid - 1, y + 5, 3, h - 10);
        star(c, mid - 5, y + h / 2, 7, "#fff5c4");
      } else {
        c.fillStyle = "#132033";
        c.fillRect(x, floor, w, HEIGHT - floor);
        c.fillStyle = "#8766ae";
        c.beginPath();
        c.moveTo(x, floor + 2);
        for (let j = 0; j <= w; j += 3)
          c.lineTo(x + j, floor + 2 + 2 * Math.sin(j * 0.13 - s.time * 4));
        c.lineTo(x + w, floor + 19);
        c.lineTo(x, floor + 19);
        c.fill();
        for (let j = 9; j < w; j += 20) {
          c.fillStyle = "#d7a5fa";
          c.fillRect(x + j, floor + 8 + (j % 5), 6, 2);
        }
      }
      if (!g.caught) {
        const y = floor - g.starHeight;
        c.strokeStyle = "#ffe6a077";
        c.lineWidth = 1.5;
        c.beginPath();
        c.arc(x + w / 2, y, 15, 0, Math.PI * 2);
        c.stroke();
        star(c, x + w / 2, y, 12, "#ffc76b");
        star(c, x + w / 2, y, 6, "#fff5be");
      }
    }
    const y = floor - s.lift,
      bob = s.jumps || reduced ? 0 : Math.sin(scroll * 0.075) * 2;
    c.fillStyle = "#12182755";
    c.beginPath();
    c.ellipse(
      HERO,
      floor,
      Math.max(6, 20 - s.lift * 0.07),
      3,
      0,
      0,
      Math.PI * 2,
    );
    c.fill();
    if (s.jumps === 2)
      for (let i = 1; i <= 4; i++)
        star(c, HERO - 12 - i * 8, y - 15 + i * 3, 5 - i * 0.8, "#ffe8a3");
    if (mascot.complete && mascot.naturalWidth)
      c.drawImage(mascot, HERO - 31, y - 58 + bob, 64, 60);
    else star(c, HERO, y - 22, 20, "#ffca78");
    if (s.time - s.lastStar < 0.48) {
      c.fillStyle = "#fff7cc";
      c.font = "bold 18px sans-serif";
      c.fillText(
        `+${5 * Math.min(s.chain, 4)}`,
        HERO + 24,
        y - 46 - (s.time - s.lastStar) * 26,
      );
    }
  };
}
