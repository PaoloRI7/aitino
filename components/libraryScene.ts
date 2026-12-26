import { jumpHeight, type Item, type Run } from "./libraryRun";

type Brush = CanvasRenderingContext2D;
export const WIDTH = 360,
  HEIGHT = 600;
const horizon = 179;

function star(c: Brush, x: number, y: number, radius: number, color: string) {
  c.fillStyle = color;
  c.beginPath();
  for (let i = 0; i < 10; i++) {
    const a = (i * Math.PI) / 5 - Math.PI / 2,
      r = i % 2 ? radius * 0.45 : radius;
    c.lineTo(x + Math.cos(a) * r, y + Math.sin(a) * r);
  }
  c.closePath();
  c.fill();
}

function piece(c: Brush, kind: Item) {
  c.fillStyle = "#17213780";
  c.beginPath();
  c.ellipse(0, 0, 32, 6, 0, 0, 2 * Math.PI);
  c.fill();
  if (kind === "books") {
    ["#bb5663", "#3f7b81", "#9a4967"].forEach((color, i) => {
      c.save();
      c.translate(i % 2 ? -5 : 3, -14 * i);
      c.rotate(i % 2 ? -0.055 : 0.04);
      c.fillStyle = color;
      c.fillRect(-30, -15, 60, 15);
      c.fillStyle = "#efd7ac";
      c.fillRect(-23, -12, 52, 8);
      c.fillStyle = "#c0a783";
      c.fillRect(-20, -7, 48, 1);
      c.fillStyle = "#e2ab67";
      c.fillRect(-27, -14, 2, 12);
      c.restore();
    });
    return;
  }
  if (kind === "ink") {
    c.fillStyle = "#322437";
    c.strokeStyle = "#d78b9d";
    c.lineWidth = 3;
    c.beginPath();
    c.ellipse(0, -20, 27, 22, 0, 0, 7);
    c.fill();
    c.stroke();
    c.fillStyle = "#c078ba";
    c.beginPath();
    c.ellipse(0, -37, 21, 6, 0, 0, 7);
    c.fill();
    for (let i = 0; i < 3; i++) {
      c.beginPath();
      c.arc(-11 + i * 9, -44 - (i % 2) * 7, 2 + i, 0, 7);
      c.fill();
    }
    return;
  }
  if (kind === "crystal") {
    c.fillStyle = "#c44e85";
    c.beginPath();
    c.moveTo(0, -62);
    c.lineTo(22, -23);
    c.lineTo(0, 0);
    c.lineTo(-22, -23);
    c.closePath();
    c.fill();
    c.fillStyle = "#ffc7da";
    c.beginPath();
    c.moveTo(0, -62);
    c.lineTo(-22, -23);
    c.lineTo(-3, -17);
    c.fill();
    return;
  }
  const gold = kind === "star";
  c.translate(0, -30);
  c.strokeStyle = gold ? "#ffe397" : "#9df8e5";
  c.lineWidth = 2;
  c.fillStyle = gold ? "#70502a" : "#125461";
  c.beginPath();
  c.arc(0, 0, 20, 0, 7);
  c.fill();
  c.stroke();
  if (gold) star(c, 0, 0, 14, "#ffdf79");
  else {
    c.fillStyle = "#d7fff4";
    c.font = "bold 19px sans-serif";
    c.textAlign = "center";
    if (kind === "shield") {
      c.beginPath();
      c.moveTo(-10, -8);
      c.lineTo(0, -12);
      c.lineTo(10, -8);
      c.quadraticCurveTo(10, 5, 0, 12);
      c.quadraticCurveTo(-10, 5, -10, -8);
      c.fill();
    } else c.fillText(kind === "combo" ? "×2" : "◷", 0, 7);
  }
}

export function scenePainter(c: Brush, reduced: boolean) {
  const sky = c.createLinearGradient(0, 0, 0, horizon + 90);
  sky.addColorStop(0, "#111832");
  sky.addColorStop(0.68, "#41426b");
  sky.addColorStop(1, "#f1ad89");
  const path = c.createLinearGradient(0, horizon, 0, 600);
  path.addColorStop(0, "#84829a");
  path.addColorStop(0.45, "#454965");
  path.addColorStop(1, "#222d48");
  // Il motivo ripetuto viene dipinto una sola volta, anche sui telefoni ad alto DPR.
  const shelf = document.createElement("canvas");
  shelf.width = 148;
  shelf.height = 792;
  const wood = shelf.getContext("2d")!;
  wood.scale(2, 2);
  wood.translate(6, 391);
  wood.fillStyle = "#28263e";
  wood.fillRect(0, -386, 65, 386);
  for (let level = 0; level < 5; level++) {
    const h = -level * 72 - 11;
    for (let b = 0; b < 6; b++) {
      const bh = 33 + ((b * 13 + level * 7) % 26);
      wood.fillStyle = ["#85556c", "#536b82", "#937459", "#457579"][
        (b + level) % 4
      ];
      wood.fillRect(5 + b * 9, h - bh, 7, bh);
      wood.fillStyle = "#d3ac7a";
      wood.fillRect(6 + b * 9, h - bh + 6, 5, 1.5);
    }
    wood.fillStyle = "#98765e";
    wood.fillRect(0, h, 66, 4);
  }
  wood.fillStyle = "#503c43";
  wood.fillRect(-4, -390, 7, 392);
  wood.fillStyle = "#dcb682";
  wood.fillRect(-4, -390, 1.5, 392);
  wood.fillStyle = "#efb969";
  wood.beginPath();
  wood.ellipse(-4, -208, 4, 9, 0, 0, 7);
  wood.fill();
  return (s: Run) => {
    const mid = 180 - s.x * 7;
    const project = (z: number) => 12 / (12 + z);
    const pos = (lane: number, k: number) => mid + (lane - s.x) * 113 * k;
    const lift = jumpHeight(s);
    const y = (k: number) => horizon + (354 + lift * (reduced ? 8 : 60)) * k;
    c.fillStyle = sky;
    c.fillRect(0, 0, 360, 600);
    for (let i = 0; i < 38; i++) {
      const x = (i * 79 + 28) % 360,
        yy = 18 + ((i * i * 13 + i * 17) % 132);
      star(c, x, yy, i % 5 === 0 ? 2.5 : 1.2, "#efdbbb");
    }
    c.fillStyle = "#ffe5ba";
    c.beginPath();
    c.arc(mid + 46, 104, 23, 0, 7);
    c.fill();
    c.save();
    c.translate(mid, horizon);
    for (let n = -4; n <= 4; n++) {
      const h = 17 + (Math.abs(n * 19) % 29),
        xx = n * 42;
      c.fillStyle = "#3b3d59";
      c.fillRect(xx - 13, -h, 26, h);
      c.beginPath();
      c.moveTo(xx - 17, -h);
      c.lineTo(xx, -h - 21);
      c.lineTo(xx + 17, -h);
      c.fill();
      c.fillStyle = "#d2b987";
      c.fillRect(xx - 5, -h + 5, 3, 7);
      c.fillRect(xx + 3, -h + 5, 3, 7);
    }
    c.restore();
    c.fillStyle = path;
    c.fillRect(0, horizon, 360, 600 - horizon);
    for (let i = 0; i < 22; i++) {
      const k = project(i * 5 + 5 - (s.distance % 5)),
        yy = y(k);
      c.fillStyle = "#c0b2a73b";
      c.fillRect(0, yy, 360, Math.max(0.5, 2 * k));
    }
    for (const l of [-1.5, -0.5, 0.5, 1.5]) {
      c.beginPath();
      c.moveTo(mid, horizon);
      c.lineTo(pos(l, 1.24), y(1.24));
      c.strokeStyle = Math.abs(l) > 1 ? "#e7bf83" : "#bdb4ab70";
      c.lineWidth = Math.abs(l) > 1 ? 2.6 : 1.2;
      c.stroke();
    }
    // Le librerie si proiettano con la stessa profondità degli ostacoli.
    for (let i = 16; i >= 0; i--) {
      const z = i * 7 + 3 - (s.distance % 7),
        k = project(z);
      for (const side of [-1, 1]) {
        const x = pos(side * 1.74, k),
          yy = y(k);
        c.save();
        c.translate(x, yy);
        c.scale(k * side, k);
        c.drawImage(shelf, -6, -391, 74, 396);
        c.restore();
      }
    }
    for (let i = s.rows.length - 1; i >= 0; i--) {
      const row = s.rows[i],
        k = project(Math.max(0, row.at - s.distance));
      for (const p of row.pieces) {
        c.save();
        c.translate(pos(p.lane, k), y(k));
        c.scale(k, k);
        piece(c, p.kind);
        c.restore();
      }
    }
    const pulse = 1 - (s.time - s.castAt) / .26;
    if (pulse > 0) {
      const k = project(Math.max(0,s.beamAt - s.distance));
      const tx = pos(s.beamLane,k), ty = y(k) - 32*k;
      c.save();
      c.globalAlpha = pulse;
      c.strokeStyle = "#91fff0";
      c.lineWidth = 2 + 3*pulse;
      c.beginPath();
      c.moveTo(222,524);
      c.quadraticCurveTo(195,430,tx,ty);
      c.stroke();
      if (s.shattered) {
        for (let i=0;i<6;i++) {
          const a=i*Math.PI/3, r=(1-pulse)*35*k;
          star(c,tx+Math.cos(a)*r,ty+Math.sin(a)*r,3*k,"#ffd5e9");
        }
      }
      c.restore();
    }
    c.save();
    c.translate(258, 572 + (reduced ? 0 : Math.sin(s.distance * 0.58) * 2.5));
    c.rotate(-0.53 - Math.max(0,pulse)*.28 - lift*.12);
    c.fillStyle = "#674857";
    c.fillRect(-5, -47, 10, 108);
    c.fillStyle = "#dbac66";
    c.fillRect(-5, -36, 10, 5);
    c.fillRect(-5, -26, 10, 3);
    star(c, 0, -51, 17, s.shield ? "#88ffdd" : "#ffd27a");
    c.restore();
  };
}
