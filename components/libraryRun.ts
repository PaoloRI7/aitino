export const HERO = 115;
export const ROOMS = ["Sala delle mappe", "Archivio d’ambra", "Osservatorio"];
export type Kind = "books" | "ink" | "lantern" | "tower" | "longInk";
export const shapes = {
  books: { w: 46, h: 42 },
  ink: { w: 85, h: 6 },
  lantern: { w: 41, h: 38 },
  tower: { w: 54, h: 116 },
  longInk: { w: 174, h: 6 },
};
export const tips: Record<Kind, string> = {
  books: "Salta quando sei vicino alla pila.",
  ink: "Stacca dal bordo per superare l’inchiostro.",
  lantern: "Sotto la lanterna puoi correre senza saltare.",
  tower: "Usa il secondo salto mentre sali per superare la torre.",
  longInk: "Aspetta prima del secondo salto: ti serve distanza.",
};

type Gate = {
  kind: Kind;
  x: number;
  starHeight: number;
  caught: boolean;
  passed: boolean;
};
export function makeRun(random = Math.random) {
  const gates: Gate[] = [];
  let x = 510;
  function add(kind: Kind, spacing: number) {
    const starHeight = {
      books: 100,
      ink: 88,
      lantern: 145,
      tower: 163,
      longInk: 117,
    }[kind];
    gates.push({ kind, x, starHeight, caught: false, passed: false });
    x += spacing;
  }
  add("books", 400);
  add("lantern", 385);
  add("ink", 380);
  add("books", 355);
  add("lantern", 370);
  // Frasi progettate a mano: cambiano tra le partite ma lasciano sempre spazio per atterrare.
  const middle: Kind[] =
    random() < 0.5
      ? ["tower", "ink", "books", "lantern", "longInk"]
      : ["longInk", "lantern", "tower", "ink", "books"];
  const end: Kind[] =
    random() < 0.5
      ? ["lantern", "tower", "longInk", "books", "tower"]
      : ["books", "longInk", "lantern", "tower", "longInk"];
  for (const k of middle) add(k, 398 + random() * 38);
  for (const k of end) add(k, 405 + random() * 26);
  return {
    gates,
    distance: 0,
    time: 0,
    lift: 0,
    vy: 0,
    jumps: 0,
    passed: 0,
    score: 0,
    chain: 0,
    stars: 0,
    lastStar: -10,
    room: 0,
    result: "running" as "running" | "lost" | "won",
    crash: null as Kind | null,
  };
}
export type Run = ReturnType<typeof makeRun>;
export function leap(s: Run) {
  if (s.result !== "running" || s.jumps === 2) return;
  s.vy = s.jumps++ === 0 ? 495 : 405;
}
export function lanternBase(gateX: number, time: number) {
  return 66 + 10 * Math.sin(time * 3 + gateX);
}

// Integrazione a piccoli passi: stessa finestra di collisione su 30, 60 e 120 Hz.
export function advance(s: Run, seconds: number) {
  for (
    let left = Math.min(seconds, 0.08);
    left > 0.000001 && s.result === "running";
  ) {
    const dt = Math.min(left, 1 / 120);
    left -= dt;
    s.time += dt;
    s.distance += dt * [248, 298, 350][s.room];
    if (s.jumps) {
      s.lift += s.vy * dt - 620 * dt * dt;
      s.vy -= 1240 * dt;
      if (s.lift <= 0) {
        s.lift = 0;
        s.vy = 0;
        s.jumps = 0;
      }
    }
    for (const g of s.gates) {
      if (g.passed) continue;
      const x = g.x - s.distance,
        { w, h } = shapes[g.kind];
      if (x > HERO + 70) break;
      const low = g.kind === "lantern" ? lanternBase(g.x, s.time) : 0;
      if (
        HERO + 12 > x + 4 &&
        HERO - 12 < x + w - 4 &&
        s.lift < h + low - 2 &&
        s.lift + 32 > low
      ) {
        s.result = "lost";
        s.crash = g.kind;
        break;
      }
      if (
        !g.caught &&
        Math.abs(x + w / 2 - HERO) < 24 &&
        Math.abs(s.lift + 22 - g.starHeight) < 25
      ) {
        g.caught = true;
        s.stars++;
        s.chain++;
        s.score += 5 * Math.min(s.chain, 4);
        s.lastStar = s.time;
      }
      if (x + w < HERO - 13) {
        g.passed = true;
        s.passed++;
        s.score += 2;
        if (!g.caught) s.chain = 0;
        s.room = Math.min(2, Math.floor(s.passed / 5));
        if (s.passed === s.gates.length) s.result = "won";
      }
    }
  }
}
