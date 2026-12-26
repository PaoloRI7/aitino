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
      at: 44,
      pieces: [
        { lane: 0, kind: "books" },
        { lane: -1, kind: "star" },
      ],
    },
  ];
  return {
    random,
    rows,
    next: 69,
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
    const pieces: Piece[] = [];
    const variety = s.time < 6 ? 1 : s.time < 14 ? 2 : 3;
    for (const lane of others.slice(
      0,
      s.time > 14 && s.random() < 0.62 ? 2 : 1,
    )) {
      pieces.push({
        lane,
        kind: (["books", "ink", "crystal"] as const)[
          Math.floor(s.random() * variety)
        ],
      });
    }
    pieces.push({
      lane: safe,
      kind:
        s.random() < 0.23
          ? (["shield", "slow", "combo"] as const)[Math.floor(s.random() * 3)]
          : "star",
    });
    s.rows.push({ at: s.next, pieces });
    s.next += 16 + s.random() * 5 + speedAt(s.time) * 0.24;
  }
  const row = s.rows[0];
  if (!row || row.at > s.distance) return;
  s.rows.shift();
  for (const p of row.pieces) {
    if (Math.abs(p.lane - s.x) > 0.53) continue;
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
        if (s.shield) {
          s.shield = false;
          s.notice = "Urto assorbito";
        } else s.lost = true;
    }
  }
}
