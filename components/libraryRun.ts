export const HERO = 115;
export const BASE_SPEED = 250;
export const MAX_SPEED = 520;
export const ACCEL = 6;
export const ROOMS = ["Sala delle mappe", "Archivio d’ambra", "Osservatorio"];

// Ostacoli: i primi tre sono "facili", gli altri entrano con il tempo.
export type Kind =
  | "books"
  | "ink"
  | "lantern"
  | "quill"
  | "longInk"
  | "tower"
  | "statue";

export const shapes: Record<Kind, { w: number; h: number }> = {
  books: { w: 46, h: 42 },
  ink: { w: 85, h: 6 },
  lantern: { w: 41, h: 38 },
  quill: { w: 66, h: 28 },
  longInk: { w: 174, h: 6 },
  tower: { w: 54, h: 116 },
  statue: { w: 42, h: 132 },
};

const starHeights: Record<Kind, number> = {
  books: 100,
  ink: 88,
  lantern: 145,
  quill: 92,
  longInk: 117,
  tower: 163,
  statue: 118,
};

export const tips: Record<Kind, string> = {
  books: "Salta quando sei vicino alla pila.",
  ink: "Stacca dal bordo per superare l’inchiostro.",
  lantern: "Sotto la lanterna puoi correre senza saltare.",
  quill: "I pennini sono bassi: un salto secco e via.",
  longInk: "Aspetta prima del secondo salto: ti serve distanza.",
  tower: "Usa il secondo salto mentre sali per superare la torre.",
  statue: "La statua è alta: doppio salto ben calibrato.",
};

// Potenziamenti raccoglibili in volo.
export type PowerKind = "shield" | "slow" | "combo";
export const powerInfo: Record<PowerKind, { label: string; tip: string }> = {
  shield: { label: "Scudo", tip: "Scudo magico: assorbe il prossimo urto." },
  slow: { label: "Tempo lento", tip: "Il tempo rallenta per qualche secondo." },
  combo: { label: "Punti ×2", tip: "Punti raddoppiati per qualche secondo." },
};

export type Obstacle = {
  kind: Kind;
  x: number;
  starHeight: number;
  caught: boolean;
  passed: boolean;
};
export type Pickup = {
  type: PowerKind;
  x: number;
  height: number;
  taken: boolean;
};

export function speedAt(time: number) {
  return Math.min(MAX_SPEED, BASE_SPEED + time * ACCEL);
}

export function makeRun(random: () => number = Math.random) {
  const s = {
    obstacles: [] as Obstacle[],
    pickups: [] as Pickup[],
    rng: random,
    spawnX: 540,
    lastBig: false,
    distance: 0,
    time: 0,
    lift: 0,
    vy: 0,
    jumps: 0,
    speed: BASE_SPEED,
    passed: 0,
    score: 0,
    chain: 0,
    stars: 0,
    lastStar: -10,
    room: 0,
    shield: 0,
    slow: 0,
    combo: 0,
    lastPower: null as PowerKind | null,
    powerTime: -10,
    flash: -10,
    result: "running" as "running" | "lost",
    crash: null as Kind | null,
  };
  while (s.spawnX < s.distance + 1400) spawnOne(s);
  return s;
}
export type Run = ReturnType<typeof makeRun>;

const bigKinds: Kind[] = ["longInk", "tower", "statue"];

function spawnOne(s: Run) {
  const hard = Math.min(1, s.time / 75);
  const pool: Kind[] = ["books", "ink", "lantern"];
  if (s.time > 8) pool.push("quill");
  if (s.time > 15) pool.push("longInk");
  if (s.time > 22) pool.push("tower");
  if (s.time > 32) pool.push("statue");
  let kind = pool[Math.floor(s.rng() * pool.length)];
  // Due ostacoli lunghi di fila non sono sempre superabili: ne evitiamo la sequenza.
  if (bigKinds.includes(kind) && s.lastBig) {
    kind = (["books", "quill", "lantern"] as Kind[])[Math.floor(s.rng() * 3)];
  }
  s.lastBig = bigKinds.includes(kind);
  const { w } = shapes[kind];
  s.obstacles.push({
    kind,
    x: s.spawnX,
    starHeight: starHeights[kind],
    caught: false,
    passed: false,
  });
  if (s.rng() < 0.24) {
    const powers: PowerKind[] = ["shield", "slow", "combo"];
    s.pickups.push({
      type: powers[Math.floor(s.rng() * 3)],
      x: s.spawnX + w + 72,
      height: 110,
      taken: false,
    });
  }
  // Distanza calcolata sulla velocità che avremo quando l'ostacolo arriverà.
  const dist = s.spawnX - s.distance;
  const tReach = s.time + dist / Math.max(90, s.speed);
  const vThen = speedAt(tReach);
  const react = Math.max(0.42, 0.64 - hard * 0.2);
  s.spawnX += w + vThen * react + 150 + s.rng() * 80;
}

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
    if (s.shield > 0) s.shield = Math.max(0, s.shield - dt);
    if (s.slow > 0) s.slow = Math.max(0, s.slow - dt);
    if (s.combo > 0) s.combo = Math.max(0, s.combo - dt);
    s.speed = speedAt(s.time);
    s.room = Math.floor(s.time / 20) % ROOMS.length;
    s.distance += dt * s.speed * (s.slow > 0 ? 0.6 : 1);
    if (s.jumps) {
      s.lift += s.vy * dt - 620 * dt * dt;
      s.vy -= 1240 * dt;
      if (s.lift <= 0) {
        s.lift = 0;
        s.vy = 0;
        s.jumps = 0;
      }
    }
    while (s.spawnX < s.distance + 1400) spawnOne(s);
    for (const o of s.obstacles) {
      if (o.passed) continue;
      const x = o.x - s.distance,
        { w, h } = shapes[o.kind];
      if (x > HERO + 90) break;
      const low = o.kind === "lantern" ? lanternBase(o.x, s.time) : 0;
      if (
        HERO + 12 > x + 4 &&
        HERO - 12 < x + w - 4 &&
        s.lift < h + low - 2 &&
        s.lift + 32 > low
      ) {
        if (s.shield > 0) {
          s.shield = 0;
          s.flash = s.time;
          o.passed = true;
          continue;
        }
        s.result = "lost";
        s.crash = o.kind;
        break;
      }
      if (
        !o.caught &&
        Math.abs(x + w / 2 - HERO) < 24 &&
        Math.abs(s.lift + 22 - o.starHeight) < 25
      ) {
        o.caught = true;
        s.stars++;
        s.chain++;
        const gain = 5 * Math.min(s.chain, 4);
        s.score += s.combo > 0 ? gain * 2 : gain;
        s.lastStar = s.time;
      }
      if (x + w < HERO - 13) {
        o.passed = true;
        s.passed++;
        s.score += s.combo > 0 ? 4 : 2;
        if (!o.caught) s.chain = 0;
      }
    }
    for (const p of s.pickups) {
      if (p.taken) continue;
      const x = p.x - s.distance;
      if (x > HERO + 60) break;
      if (Math.abs(x - HERO) < 26 && Math.abs(s.lift + 22 - p.height) < 32) {
        p.taken = true;
        s.lastPower = p.type;
        s.powerTime = s.time;
        s.score += 3;
        if (p.type === "shield") s.shield = 6;
        else if (p.type === "slow") s.slow = 6;
        else s.combo = 8;
      }
    }
    while (
      s.obstacles.length &&
      s.obstacles[0].passed &&
      s.obstacles[0].x - s.distance + 80 < 0
    )
      s.obstacles.shift();
    while (
      s.pickups.length &&
      (s.pickups[0].taken || s.pickups[0].x - s.distance + 60 < 0)
    )
      s.pickups.shift();
  }
}
