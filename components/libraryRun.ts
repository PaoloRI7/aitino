export const BASE_SPEED = 11,
  MAX_SPEED = 24;
export const speedAt = (seconds: number) =>
  Math.min(MAX_SPEED, BASE_SPEED + seconds * 0.18);
export type Item =
  "books" | "ink" | "crystal" | "star" | "shield" | "slow" | "combo";
type Piece = { lane: number; kind: Item };
export type Row = { at: number; pieces: Piece[] };
export type Run = ReturnType<typeof makeRun>;
export const labels: Record<Item, string> = {
  books: "Pila di libri",
  ink: "Calderone",
  crystal: "Sigillo",
  star: "Stella",
  shield: "Scudo",
  slow: "Tempo lento",
  combo: "Punti doppi",
};
export function makeRun(random = Math.random) {
  const rows: Row[] = [
    {
      at: 32,
      pieces: [-1, 0, 1].map(lane => ({ lane, kind: "books" })),
    },
  ];
  return {
    random,
    rows,
    next: 52,
    wave: 1,
    jumpStart: -10,
    castAt: -10,
    beamLane: 0,
    beamAt: 0,
    shattered: false,
    time: 0,
    distance: 0,
    speed: BASE_SPEED,
    lane: 0,
    x: 0,
    bonus: 0,
    stars: 0,
    shield: false,
    slow: 0,
    combo: 0,
    lost: false,
    notice: "",
    noticeUntil: 0,
  };
}
export function steer(s: Run, direction: number) {
  if (!s.lost)
    s.lane = Math.max(-1, Math.min(1, s.lane + Math.sign(direction)));
}
const AIRTIME = .78;
export function jumpHeight(s: Run) {
  const phase = (s.time - s.jumpStart) / AIRTIME;
  return Math.max(0, 4 * phase * (1 - phase));
}
export function jump(s: Run) {
  if (!s.lost && s.time - s.jumpStart >= AIRTIME) s.jumpStart = s.time;
}
export function cast(s: Run) {
  if (s.lost || s.time - s.castAt < .46) return;
  s.castAt = s.time;
  s.beamLane = s.lane;
  s.beamAt = s.distance + 32;
  s.shattered = false;
  for (const row of s.rows) {
    if (row.at > s.beamAt) break;
    const target = row.pieces.find(p => p.lane === s.beamLane && ["crystal","books","ink"].includes(p.kind));
    if (!target) continue;
    s.beamAt = row.at;
    if (target.kind === "crystal") {
      row.pieces = row.pieces.filter(p => p !== target);
      s.bonus += s.combo > s.time ? 40 : 20;
      s.notice = "Sigillo spezzato!";
      s.noticeUntil = s.time + .7;
      s.shattered = true;
    }
    break;
  }
}
export function advance(s: Run, seconds: number) {
  if (s.lost) return;
  const dt = Math.min(0.08, Math.max(0, seconds));
  s.time += dt;
  s.speed = speedAt(s.time) * (s.slow > s.time ? 0.65 : 1);
  s.distance += s.speed * dt;
  s.x += Math.sign(s.lane - s.x) * Math.min(Math.abs(s.lane - s.x), 6.5 * dt);
  while (s.next < s.distance + 105) {
    const safe = Math.floor(s.random() * 3) - 1;
    const others = [-1, 0, 1].filter((l) => l !== safe);
    if (s.random() < 0.5) others.reverse();
    const beat = s.wave++ % 6;
    const reward: Item = s.random() < .23
      ? (["shield","slow","combo"] as const)[Math.floor(s.random()*3)] : "star";
    // Frasi di sei battute: salto, tiro, slalom, scelta, varco, recupero.
    const pattern: Item[] = [
      ["books","books","books"], ["crystal","crystal","crystal"],
      ["ink",reward,"ink"], ["ink","books","crystal"],
      ["ink","crystal","ink"], ["books",reward,"ink"],
    ][beat] as Item[];
    const pieces = [others[0],safe,others[1]].map((lane,i) => ({lane,kind:pattern[i]}));
    s.rows.push({ at: s.next, pieces });
    s.next += Math.max(12, speedAt(s.time) * (1.18 + s.random() * .22));
  }
  const row = s.rows[0];
  if (!row || row.at > s.distance) return;
  s.rows.shift();
  for (const p of row.pieces) {
    if (p.lane !== Math.round(s.x)) continue;
    s.notice = labels[p.kind];
    s.noticeUntil = s.time + 1.2;
    switch (p.kind) {
      case "star":
        s.stars++;
        s.bonus += s.combo > s.time ? 50 : 25;
        break;
      case "shield":
        s.shield = true;
        break;
      case "combo":
        s.combo = s.time + 8;
        break;
      case "slow":
        s.slow = s.time + 6;
        break;
      default:
        if (p.kind === "books" && jumpHeight(s) >= .35) {
          s.bonus += s.combo > s.time ? 30 : 15;
          s.notice = "Salto riuscito!";
          break;
        }
        if (s.shield) {
          s.shield = false;
          s.notice = "Urto assorbito";
        } else s.lost = true;
    }
  }
}
