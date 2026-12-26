import { test, expect } from "@playwright/test";
import {
  advance,
  cast,
  jump,
  makeRun,
  steer,
  MAX_SPEED,
  type Item,
} from "../components/libraryRun";

test("il corridoio accelera e ogni ondata si supera con le azioni disponibili", () => {
  let seed = 42;
  const s = makeRun(
    () => (seed = (Math.imul(seed, 1664525) + 1013904223) >>> 0) / 4294967296,
  );
  for (let i = 0; i < 90 * 60; i++) {
    const row = s.rows[0];
    const safe = row.pieces.find(
      (p) => !["books", "ink", "crystal"].includes(p.kind),
    ) ?? row.pieces.find(p => p.kind === "books" || p.kind === "crystal");
    if (safe && row.pieces.some(p => p.lane === s.lane)) {
      steer(s, safe.lane - s.lane);
      const eta = (row.at - s.distance)/s.speed;
      if (safe.kind === "books" && eta < .4) jump(s);
      if (safe.kind === "crystal" && eta < .65) cast(s);
    }
    advance(s, 1 / 60);
    expect(s.rows.length).toBeLessThan(12);
  }
  expect(s.lost).toBe(false);
  expect(s.time).toBeGreaterThan(89);
  expect(s.stars).toBeGreaterThan(10);
  expect(s.distance).toBeGreaterThan(1200);
  expect(s.speed).toBeLessThanOrEqual(MAX_SPEED);
});

test("le magie rispettano corsia, ostacoli e ricarica; il salto non rompe i sigilli", () => {
  const s = makeRun();
  s.rows = [
    {at:4, pieces:[{lane:0,kind:"books"}]},
    {at:9, pieces:[{lane:0,kind:"crystal"},{lane:1,kind:"crystal"}]},
  ];
  cast(s);
  expect(s.shattered).toBe(false);
  jump(s);
  for (let i=0;i<24;i++) advance(s,1/60);
  expect(s.lost).toBe(false);
  expect(s.bonus).toBe(15);
  cast(s);
  expect(s.rows[0].pieces).toHaveLength(2);
  for (let i=0;i<5;i++) advance(s,1/60);
  cast(s);
  expect(s.rows[0].pieces).toEqual([{lane:1,kind:"crystal"}]);
  const miss=makeRun();
  miss.rows=[{at:4,pieces:[{lane:0,kind:"crystal"}]}];
  jump(miss);
  for(let i=0;i<30;i++) advance(miss,1/60);
  expect(miss.lost).toBe(true);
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
