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
// Pennini bassi: una fila di piume appuntite da saltare.
function quills(c: Brush, x: number, w: number) {
  c.fillStyle = "#1d2436";
  c.fillRect(x - 4, floor - 6, w + 8, 10);
  for (let i = 0; i < 5; i++) {
    const px = x + 8 + i * ((w - 16) / 4);
    c.strokeStyle = "#3a4a6b";
    c.lineWidth = 4;
    c.beginPath();
    c.moveTo(px, floor - 4);
    c.lineTo(px + 2, floor - 26);
    c.stroke();
    c.fillStyle = "#9fb3d1";
    c.beginPath();
    c.moveTo(px - 4, floor - 24);
    c.lineTo(px + 4, floor - 24);
    c.lineTo(px, floor - 40);
    c.closePath();
    c.fill();
    c.fillStyle = "#5b6c8f";
    c.fillRect(px - 1, floor - 40, 2, 6);
  }
}
// Statua su piedistallo: molto alta, serve il doppio salto.
function statue(c: Brush, x: number, w: number, h: number) {
  c.fillStyle = "#6b6f7e";
  c.fillRect(x - 6, floor - 22, w + 12, 22);
  c.fillStyle = "#878c9c";
  c.fillRect(x - 4, floor - 22, w + 8, 5);
  c.fillStyle = "#9aa0b0";
  c.fillRect(x + 5, floor - h + 30, w - 10, h - 52);
  c.fillStyle = "#7e8496";
  c.fillRect(x + w - 11, floor - h + 30, 6, h - 52);
  c.fillStyle = "#c3bded";
  c.beginPath();
  c.ellipse(x + w / 2, floor - h + 22, w / 2 - 2, 18, 0, 0, Math.PI * 2);
  c.fill();
  c.fillStyle = "#d9d5f0";
  c.beginPath();
  c.arc(x + w / 2 - 5, floor - h + 20, 3.5, 0, Math.PI * 2);
  c.fill();
}
// Potenziamento in volo: sfera luminosa con simbolo.
function powerOrb(
  c: Brush,
  x: number,
  y: number,
  type: "shield" | "slow" | "combo",
  t: number,
) {
  const pulse = 1 + 0.08 * Math.sin(t * 6 + x * 0.05);
  const color =
    type === "shield" ? "#7fd8ff" : type === "slow" ? "#c8a6ff" : "#ffd36b";
  c.save();
  c.globalAlpha = 0.35;
  c.fillStyle = color;
  c.beginPath();
  c.arc(x, y, 20 * pulse, 0, Math.PI * 2);
  c.fill();
  c.globalAlpha = 1;
  c.strokeStyle = color;
  c.lineWidth = 2;
  c.beginPath();
  c.arc(x, y, 15, 0, Math.PI * 2);
  c.stroke();
  c.fillStyle = "#0e1e2a";
  c.beginPath();
  c.arc(x, y, 12, 0, Math.PI * 2);
  c.fill();
  c.fillStyle = color;
  if (type === "shield") {
    c.beginPath();
    c.moveTo(x, y - 8);
    c.lineTo(x + 7, y - 4);
    c.lineTo(x + 6, y + 6);
    c.lineTo(x, y + 9);
    c.lineTo(x - 6, y + 6);
    c.lineTo(x - 7, y - 4);
    c.closePath();
    c.fill();
  } else if (type === "slow") {
    c.lineWidth = 2.4;
    c.strokeStyle = color;
    c.beginPath();
    c.arc(x, y, 7, 0, Math.PI * 2);
    c.stroke();
    c.beginPath();
    c.moveTo(x, y);
    c.lineTo(x, y - 5);
    c.moveTo(x, y);
    c.lineTo(x + 4, y + 2);
    c.stroke();
  } else {
    c.font = "bold 14px sans-serif";
    c.textAlign = "center";
    c.textBaseline = "middle";
    c.fillText("×2", x, y + 1);
  }
  c.restore();
}
// L'eroe disegnato in codice: gattino mago animato (gambe, coda, orecchie, occhi).
function hero(c: Brush, s: Run, reduced: boolean) {
  const y = floor - s.lift,
    t = s.time;
  const run = s.jumps === 0 && !reduced;
  const cycle = s.distance * 0.16;
  const legA = run ? Math.sin(cycle) * 7 : 0;
  const legB = run ? Math.sin(cycle + Math.PI) * 7 : 0;
  const wag = Math.sin(t * (run ? 11 : 3)) * (run ? 0.7 : 0.35);
  c.save();
  c.translate(HERO, y);
  // coda
  c.strokeStyle = "#40296E";
  c.lineWidth = 7;
  c.lineCap = "round";
  c.beginPath();
  c.moveTo(-14, -20);
  c.quadraticCurveTo(-34, -22 + wag * 8, -30 - wag * 6, -44 + wag * 10);
  c.stroke();
  // zampe
  c.strokeStyle = "#2C1C54";
  c.lineWidth = 7;
  c.beginPath();
  c.moveTo(-6, -8);
  c.lineTo(-6, 2 + legA);
  c.stroke();
  c.beginPath();
  c.moveTo(7, -8);
  c.lineTo(7, 2 + legB);
  c.stroke();
  // corpo + pancia
  c.fillStyle = "#56368A";
  c.beginPath();
  c.ellipse(0, -18, 20, 17, 0, 0, Math.PI * 2);
  c.fill();
  c.fillStyle = "#EBD6B5";
  c.beginPath();
  c.ellipse(3, -15, 11, 11, 0, 0, Math.PI * 2);
  c.fill();
  // testa
  c.fillStyle = "#56368A";
  c.beginPath();
  c.ellipse(5, -40, 16, 14, 0, 0, Math.PI * 2);
  c.fill();
  // orecchie
  c.beginPath();
  c.moveTo(-6, -50);
  c.lineTo(-2, -64);
  c.lineTo(8, -52);
  c.closePath();
  c.fill();
  c.beginPath();
  c.moveTo(12, -52);
  c.lineTo(21, -63);
  c.lineTo(21, -47);
  c.closePath();
  c.fill();
  c.fillStyle = "#754B62";
  c.beginPath();
  c.moveTo(-2, -52);
  c.lineTo(0, -60);
  c.lineTo(5, -52);
  c.closePath();
  c.fill();
  // muso
  c.fillStyle = "#E8A87C";
  c.beginPath();
  c.ellipse(8, -35, 7, 5, 0, 0, Math.PI * 2);
  c.fill();
  c.fillStyle = "#3C3360";
  c.beginPath();
  c.arc(8, -37, 2, 0, Math.PI * 2);
  c.fill();
  // occhi con lampeggio
  const blink = !reduced && (t * 0.7) % 3.4 < 0.11 ? 0.15 : 1;
  c.fillStyle = "#15069A";
  c.beginPath();
  c.ellipse(0, -42, 2.2, 3.2 * blink, 0, 0, Math.PI * 2);
  c.fill();
  c.beginPath();
  c.ellipse(11, -43, 2.2, 3.2 * blink, 0, 0, Math.PI * 2);
  c.fill();
  c.fillStyle = "#ffffff";
  c.beginPath();
  c.arc(0.7, -43.5, 0.9, 0, Math.PI * 2);
  c.arc(11.7, -44.5, 0.9, 0, Math.PI * 2);
  c.fill();
  // cappello da mago
  c.fillStyle = "#4F3382";
  c.beginPath();
  c.moveTo(-12, -52);
  c.quadraticCurveTo(4, -98, 24, -52);
  c.closePath();
  c.fill();
  c.beginPath();
  c.ellipse(6, -52, 24, 6, 0, 0, Math.PI * 2);
  c.fill();
  c.strokeStyle = "#2B2446";
  c.lineWidth = 2;
  c.beginPath();
  c.moveTo(-6, -56);
  c.quadraticCurveTo(4, -60, 18, -54);
  c.stroke();
  star(c, 3, -72, 5.5, "#FCCB14");
  // bacchetta sollevata durante il salto
  if (s.jumps > 0) {
    c.strokeStyle = "#2C1C54";
    c.lineWidth = 5;
    c.beginPath();
    c.moveTo(13, -26);
    c.lineTo(22, -40);
    c.stroke();
    star(c, 23, -42, 5, "#FFE8A3");
  }
  c.restore();
}

export function scenePainter(c: Brush, reduced: boolean) {
  const sprite = new Image();
  sprite.src = "/media/dino_aitino.svg";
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
    // Linee di velocità quando si corre forte.
    if (!reduced && s.speed > 360) {
      const a = Math.min(0.22, (s.speed - 360) / 800);
      c.strokeStyle = `rgba(255,240,210,${a})`;
      c.lineWidth = 2;
      for (let i = 0; i < 7; i++) {
        const y = 40 + ((i * 53) % 190),
          x = WIDTH - ((scroll * (0.9 + i * 0.05) + i * 140) % (WIDTH + 120));
        c.beginPath();
        c.moveTo(x, y);
        c.lineTo(x + 46, y);
        c.stroke();
      }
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
    for (const o of s.obstacles) {
      const x = o.x - scroll,
        { w, h } = shapes[o.kind];
      if (x + w < 0 || x > WIDTH) continue;
      if (o.kind === "books" || o.kind === "tower") pile(c, x, h, w);
      else if (o.kind === "quill") quills(c, x, w);
      else if (o.kind === "statue") statue(c, x, w, h);
      else if (o.kind === "lantern") {
        const y = floor - lanternBase(o.x, s.time) - h,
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
      if (!o.caught) {
        const y = floor - o.starHeight;
        c.strokeStyle = "#ffe6a077";
        c.lineWidth = 1.5;
        c.beginPath();
        c.arc(x + w / 2, y, 15, 0, Math.PI * 2);
        c.stroke();
        star(c, x + w / 2, y, 12, "#ffc76b");
        star(c, x + w / 2, y, 6, "#fff5be");
      }
    }
    for (const pk of s.pickups) {
      if (pk.taken) continue;
      const x = pk.x - scroll,
        y = floor - pk.height;
      if (x < -30 || x > WIDTH + 30) continue;
      powerOrb(c, x, y, pk.type, s.time);
    }
    // ombra sotto l'eroe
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
        star(c, HERO - 12 - i * 8, floor - s.lift - 15 + i * 3, 5 - i * 0.8, "#ffe8a3");
    // bagliore dello scudo
    if (s.shield > 0) {
      c.strokeStyle = "#7fd8ffcc";
      c.lineWidth = 3;
      c.beginPath();
      c.arc(HERO, floor - s.lift - 22, 34, 0, Math.PI * 2);
      c.stroke();
    }
    if (sprite.complete && sprite.naturalWidth) {
      const step = reduced || s.jumps ? 0 : Math.sin(s.distance * 0.055);
      c.save();
      c.translate(HERO, floor - s.lift - Math.abs(step) * 2);
      c.rotate(reduced ? 0 : s.jumps ? Math.max(-0.12, Math.min(0.1, -s.vy / 3500)) : step * 0.045);
      c.scale(1 - step * 0.018, 1 + step * 0.018);
      c.shadowColor = "#f9e8b9";
      c.shadowBlur = 2;
      c.drawImage(sprite, -30, -50, 56, 51);
      c.restore();
    } else {
      hero(c, s, reduced);
    }
    if (s.time - s.flash < 0.35) {
      c.strokeStyle = `rgba(255,255,255,${1 - (s.time - s.flash) / 0.35})`;
      c.lineWidth = 4;
      c.beginPath();
      c.arc(HERO, floor - s.lift - 22, 30 + (s.time - s.flash) * 120, 0, Math.PI * 2);
      c.stroke();
    }
    if (s.time - s.lastStar < 0.48) {
      c.fillStyle = "#fff7cc";
      c.font = "bold 18px sans-serif";
      c.fillText(
        `+${s.combo > 0 ? 5 * Math.min(s.chain, 4) * 2 : 5 * Math.min(s.chain, 4)}`,
        HERO + 24,
        floor - s.lift - 46 - (s.time - s.lastStar) * 26,
      );
    }
  };
}
