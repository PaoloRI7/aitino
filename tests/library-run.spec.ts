import { expect, test } from "@playwright/test";
import {
  advance,
  BASE_SPEED,
  leap,
  makeRun,
  MAX_SPEED,
  ROOMS,
  speedAt,
} from "../components/libraryRun";

// Generatore deterministico: rende ripetibili le partite simulate.
function seeded(seed: number) {
  let x = seed >>> 0;
  return () => {
    x = (x * 1664525 + 1013904223) >>> 0;
    return x / 4294967296;
  };
}

test("la corsa è infinita e la velocità cresce nel tempo", () => {
  const s = makeRun(seeded(42));
  let maxObstacles = 0;
  for (let frame = 0; frame < 60 * 60 && s.result === "running"; frame++) {
    s.shield = 6; // invincibile: isoliamo la progressione dal rischio di urto
    advance(s, 1 / 60);
    maxObstacles = Math.max(maxObstacles, s.obstacles.length);
  }
  expect(s.result).toBe("running");
  expect(s.time).toBeGreaterThan(59);
  expect(s.distance).toBeGreaterThan(0);
  expect(s.speed).toBe(MAX_SPEED);
  expect(s.room).toBeLessThan(ROOMS.length);
  // Gli elementi superati vengono rimossi: la lista resta corta.
  expect(maxObstacles).toBeLessThan(30);
});

test("la velocità è monotona e limitata", () => {
  expect(speedAt(0)).toBe(BASE_SPEED);
  expect(speedAt(10)).toBeGreaterThan(speedAt(5));
  expect(speedAt(1000)).toBe(MAX_SPEED);
});

test("con il tempo entrano tutti gli ostacoli e compaiono i potenziamenti", () => {
  const s = makeRun(seeded(42));
  const kinds = new Set<string>();
  let pickupsSeen = false;
  for (let frame = 0; frame < 60 * 60 && s.result === "running"; frame++) {
    s.shield = 6;
    advance(s, 1 / 60);
    for (const o of s.obstacles) kinds.add(o.kind);
    if (s.pickups.length) pickupsSeen = true;
  }
  for (const kind of [
    "books",
    "ink",
    "lantern",
    "quill",
    "longInk",
    "tower",
    "statue",
  ])
    expect(kinds.has(kind), `manca ${kind}`).toBe(true);
  expect(pickupsSeen).toBe(true);
});

test("il terzo salto non ha effetto e senza comandi si perde", () => {
  const s = makeRun(seeded(42));
  leap(s);
  advance(s, 0.08);
  leap(s);
  advance(s, 0.08);
  const before = s.vy;
  leap(s);
  expect(s.vy).toBe(before);

  const idle = makeRun(seeded(42));
  while (idle.time < 25 && idle.result === "running") advance(idle, 1 / 60);
  expect(idle.result).toBe("lost");
  expect(idle.crash).toBe("books");
});
