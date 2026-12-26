import { test, expect } from "@playwright/test";
import {
  advance,
  makeRun,
  steer,
  MAX_SPEED,
  type Item,
} from "../components/libraryRun";

test("il corridoio accelera e mantiene sempre una corsia percorribile", () => {
  let seed = 42;
  const s = makeRun(
    () => (seed = (Math.imul(seed, 1664525) + 1013904223) >>> 0) / 4294967296,
  );
  for (let i = 0; i < 90 * 60; i++) {
    const row = s.rows[0];
    const safe = row.pieces.find(
      (p) => !["books", "ink", "crystal"].includes(p.kind),
    )!;
    expect(safe).toBeTruthy();
    steer(s, safe.lane - s.lane);
    advance(s, 1 / 60);
    expect(s.rows.length).toBeLessThan(10);
  }
  expect(s.lost).toBe(false);
  expect(s.time).toBeGreaterThan(89);
  expect(s.stars).toBeGreaterThan(10);
  expect(s.distance).toBeGreaterThan(1200);
  expect(s.speed).toBeLessThanOrEqual(MAX_SPEED);
});

test("scudo, tempo lento e punti doppi hanno effetti distinti", () => {
  const s = makeRun();
  const collect = (kind: Item) => {
    s.rows.unshift({ at: s.distance, pieces: [{ lane: 0, kind }] });
    advance(s, 0.01);
  };
  collect("shield");
  collect("books");
  expect(s.lost).toBe(false);
  expect(s.shield).toBe(false);
  collect("slow");
  advance(s, 0.01);
  expect(s.speed).toBeLessThan(11);
  collect("combo");
  collect("star");
  expect(s.bonus).toBe(50);
  collect("ink");
  expect(s.lost).toBe(true);
});
