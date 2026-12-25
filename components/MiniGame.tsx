import { useEffect, useRef, useState } from "react";
import { dinoAitino } from "../assets/images";

// Un solo spazio logico: salto, collisioni e tempo di reazione restano uguali sul telefono.
const W = 720,
  H = 280,
  FLOOR = 220,
  HERO = 102;
type Item = { x: number; height: number; star: boolean };

function hill(
  ctx: CanvasRenderingContext2D,
  offset: number,
  base: number,
  fill: string,
) {
  ctx.fillStyle = fill;
  ctx.beginPath();
  ctx.moveTo(-200, H);
  for (let x = -200; x <= W + 200; x += 180) {
    const pos = x - (offset % 180);
    ctx.lineTo(pos, base);
    ctx.quadraticCurveTo(pos + 90, base - 68, pos + 180, base);
  }
  ctx.lineTo(W + 200, H);
  ctx.closePath();
  ctx.fill();
}

function sparkle(
  ctx: CanvasRenderingContext2D,
  x: number,
  y: number,
  size: number,
) {
  ctx.beginPath();
  for (let i = 0; i < 8; i++) {
    const angle = (Math.PI * i) / 4,
      r = i % 2 ? size * 0.32 : size;
    ctx.lineTo(x + Math.cos(angle) * r, y + Math.sin(angle) * r);
  }
  ctx.closePath();
  ctx.fill();
}

export function MiniGame() {
  const canvas = useRef<HTMLCanvasElement>(null),
    jump = useRef<() => void>(() => {});
  const [round, setRound] = useState(0),
    [over, setOver] = useState(false);
  const [score, setScore] = useState(0),
    [best, setBest] = useState(0);
  useEffect(() => {
    const surface = canvas.current!,
      ctx = surface.getContext("2d");
    if (!ctx) return;
    const dpr = Math.min(window.devicePixelRatio || 1, 2);
    surface.width = W * dpr;
    surface.height = H * dpr;
    ctx.scale(dpr, dpr);
    const mascot = new Image();
    mascot.src = dinoAitino;
    const sky = ctx.createLinearGradient(0, 0, 0, FLOOR);
    sky.addColorStop(0, "#d0f3f5");
    sky.addColorStop(1, "#fff3c8");
    let lift = 0,
      velocity = 0,
      elapsed = 0,
      distance = 0,
      next = 1,
      points = 0,
      ended = false,
      last = 0,
      raf = 0;
    let items: Item[] = [];
    jump.current = () => {
      if (!ended && lift === 0 && velocity === 0) velocity = 490;
    };
    const clockReset = () => {
      last = 0;
    };
    document.addEventListener("visibilitychange", clockReset);
    surface.focus({ preventScroll: true });

    const frame = (now: number) => {
      const dt =
        last && !document.hidden ? Math.min(0.032, (now - last) / 1000) : 0;
      last = now;
      elapsed += dt;
      const speed = Math.min(365, 230 + elapsed * 1.6);
      distance += dt * speed;
      lift = Math.max(0, lift + velocity * dt - 570 * dt * dt);
      velocity = lift ? velocity - 1140 * dt : 0;
      if (elapsed >= next) {
        items.push({ x: W + 20, height: 30 + Math.random() * 12, star: true });
        next = elapsed + 1.45 + Math.random() * 0.55;
      }
      ctx.fillStyle = sky;
      ctx.fillRect(0, 0, W, H);
      ctx.fillStyle = "#ffe29c";
      ctx.beginPath();
      ctx.arc(610, 58, 30, 0, Math.PI * 2);
      ctx.fill();
      hill(ctx, distance * 0.12, 180, "#a9dad1");
      hill(ctx, distance * 0.28, 204, "#70b7a3");
      ctx.fillStyle = "#345e59";
      ctx.fillRect(0, FLOOR, W, H - FLOOR);
      ctx.fillStyle = "#b9e37f";
      ctx.fillRect(0, FLOOR, W, 7);
      ctx.fillStyle = "#56817a";
      for (let x = -(distance % 48); x < W; x += 48)
        ctx.fillRect(x, FLOOR + 20, 17, 3);
      for (const item of items) {
        item.x -= dt * speed;
        const x = item.x,
          h = item.height;
        ctx.fillStyle = "#614c76";
        ctx.beginPath();
        ctx.moveTo(x, FLOOR);
        ctx.lineTo(x + 6, FLOOR - h * 0.7);
        ctx.lineTo(x + 17, FLOOR - h);
        ctx.lineTo(x + 29, FLOOR - h * 0.65);
        ctx.lineTo(x + 35, FLOOR);
        ctx.fill();
        ctx.fillStyle = "#bd9bd6";
        ctx.beginPath();
        ctx.moveTo(x + 17, FLOOR - h);
        ctx.lineTo(x + 29, FLOOR - h * 0.65);
        ctx.lineTo(x + 22, FLOOR - 4);
        ctx.fill();
        if (item.star) {
          const starY = FLOOR - h - 43;
          ctx.fillStyle = "#9a610b";
          sparkle(ctx, x + 16, starY, 13);
          ctx.fillStyle = "#ffe188";
          sparkle(ctx, x + 16, starY, 10);
          if (
            Math.abs(HERO + 20 - x - 16) < 26 &&
            Math.abs(FLOOR - lift - 22 - starY) < 30
          ) {
            item.star = false;
            points += 5;
            setScore(points);
          }
        }
        if (HERO + 32 > x + 8 && HERO + 9 < x + 28 && lift < h - 8)
          ended = true;
        if (x + 35 < HERO && x + 35 + dt * speed >= HERO && !ended) {
          points++;
          setScore(points);
        }
      }
      items = items.filter((o) => o.x > -50);
      ctx.fillStyle = "#335d5744";
      ctx.beginPath();
      ctx.ellipse(HERO + 23, FLOOR, 21 - lift * 0.06, 4, 0, 0, Math.PI * 2);
      ctx.fill();
      if (mascot.complete && mascot.naturalWidth)
        ctx.drawImage(mascot, HERO - 7, FLOOR - 52 - lift, 54, 54);
      else {
        ctx.fillStyle = "#087c70";
        ctx.fillRect(HERO, FLOOR - 36 - lift, 36, 36);
      }
      if (ended) {
        setOver(true);
        setBest((v) => Math.max(v, points));
      } else raf = requestAnimationFrame(frame);
    };
    raf = requestAnimationFrame(frame);
    return () => {
      cancelAnimationFrame(raf);
      jump.current = () => {};
      document.removeEventListener("visibilitychange", clockReset);
    };
  }, [round]);

  return (
    <section
      aria-label="La corsa delle stelle"
      className="overflow-hidden rounded-2xl border border-teal-900 bg-teal-950 text-white"
    >
      <div className="flex flex-wrap justify-between items-center gap-2 px-4 py-3">
        <h3 className="font-bold">La corsa delle stelle</h3>
        <span className="font-bold tabular-nums text-amber-200">
          {score} punti
        </span>
      </div>
      <canvas
        ref={canvas}
        tabIndex={0}
        role="button"
        aria-label="Salta sulla pista"
        onPointerDown={(e) => {
          e.currentTarget.focus({ preventScroll: true });
          jump.current();
        }}
        onKeyDown={(e) => {
          if (["Space", "ArrowUp", "Enter"].includes(e.code)) {
            e.preventDefault();
            if (!e.repeat) jump.current();
          }
        }}
        className="block w-full aspect-[18/7] touch-manipulation cursor-pointer focus-visible:outline-amber-400 focus-visible:-outline-offset-4"
      />
      <div className="px-4 py-3 text-sm">
        {over ? (
          <div className="flex flex-wrap justify-between items-center gap-2">
            <p role="status">Corsa finita · Record della sessione: {best}</p>
            <button
              onClick={() => {
                setOver(false);
                setScore(0);
                setRound((v) => v + 1);
              }}
              className="rounded-full px-4 py-2 font-bold bg-amber-300 text-slate-900"
            >
              Rigioca
            </button>
          </div>
        ) : (
          "Tocca la pista o premi spazio per saltare. Evita i cristalli e raccogli le stelle."
        )}
      </div>
    </section>
  );
}
