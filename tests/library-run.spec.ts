import { expect, test } from "@playwright/test";
import { advance, HERO, leap, makeRun, shapes } from "../components/libraryRun";

test("le due varianti si completano con salti temporizzati in tutte le sale", () => {
  for (const variant of [0.1, 0.9]) {
    for (const hz of [30, 60, 120]) {
      const s = makeRun(() => variant);
      let started = -1,
        gateIndex = -1;
      for (let frame = 0; frame < hz * 45 && s.result === "running"; frame++) {
        const g = s.gates[s.passed],
          big = g.kind === "tower" || g.kind === "longInk";
        const speed = [248, 298, 350][s.room];
        const eta = (g.x - s.distance + shapes[g.kind].w / 2 - HERO) / speed;
        if (
          g.kind !== "lantern" &&
          gateIndex !== s.passed &&
          eta < (big ? 0.69 : 0.43)
        ) {
          leap(s);
          gateIndex = s.passed;
          started = s.time;
        } else if (
          big &&
          gateIndex === s.passed &&
          s.jumps === 1 &&
          s.time - started > 0.29
        )
          leap(s);
        advance(s, 1 / hz);
      }
      expect(
        s.result,
        `variante ${variant}, ${hz} Hz, varco ${s.passed}: ${s.crash}`,
      ).toBe("won");
      expect(s.stars).toBeGreaterThan(4);
      expect(s.room).toBe(2);
    }
  }
});

test("il terzo salto non ha effetto e senza comandi si perde", () => {
  const s = makeRun();
  leap(s);
  advance(s, 0.08);
  leap(s);
  advance(s, 0.08);
  const before = s.vy;
  leap(s);
  expect(s.vy).toBe(before);
  const idle = makeRun();
  while (idle.time < 5 && idle.result === "running") advance(idle, 1 / 60);
  expect(idle.crash).toBe("books");
});
