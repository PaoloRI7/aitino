import { useEffect, useRef, useState } from "react";
import { advance, makeRun, steer, type Run } from "./libraryRun";
import { HEIGHT, WIDTH, scenePainter } from "./libraryScene";

function readout(s: Run) {
  const meters = Math.floor(s.distance);
  return {
    meters,
    points: meters + s.bonus,
    lost: s.lost,
    lane: s.lane,
    stars: s.stars,
    notice: s.lost || s.noticeUntil > s.time ? s.notice : "",
    power: [
      s.shield && "Scudo",
      s.slow > s.time && "Tempo lento",
      s.combo > s.time && "Punti ×2",
    ]
      .filter(Boolean)
      .join(" · "),
  };
}
export function MiniGame({ paused = false }: { paused?: boolean }) {
  const surface = useRef<HTMLCanvasElement>(null),
    run = useRef<Run | null>(null);
  const suspended = useRef(paused);
  suspended.current = paused;
  const startX = useRef<number | null>(null);
  const [round, replay] = useState(0),
    [hud, setHud] = useState(() => readout(makeRun()));
  const best = useRef(0);
  useEffect(() => {
    const canvas = surface.current!,
      ctx = canvas.getContext("2d");
    if (!ctx) return;
    const dpr = Math.min(window.devicePixelRatio || 1, 2);
    canvas.width = WIDTH * dpr;
    canvas.height = HEIGHT * dpr;
    ctx.scale(dpr, dpr);
    const paint = scenePainter(
      ctx,
      matchMedia("(prefers-reduced-motion: reduce)").matches,
    );
    const s = makeRun();
    run.current = s;
    startX.current = null;
    setHud(readout(s));
    paint(s);
    canvas.focus({ preventScroll: true });
    let last = 0,
      stamp = 0,
      frame = 0;
    function tick(t: number) {
      if (!document.hidden && !suspended.current) {
        if (last) advance(s, (t - last) / 1000);
        paint(s);
        if (t - stamp > 100 || s.lost) {
          const h = readout(s);
          setHud(h);
          best.current = Math.max(best.current, h.points);
          stamp = t;
        }
        last = t;
      } else last = 0;
      if (!s.lost) frame = requestAnimationFrame(tick);
    }
    const reset = () => {
      last = 0;
      startX.current = null;
    };
    document.addEventListener("visibilitychange", reset);
    frame = requestAnimationFrame(tick);
    return () => {
      cancelAnimationFrame(frame);
      document.removeEventListener("visibilitychange", reset);
      run.current = null;
    };
  }, [round]);
  function move(dir: number) {
    if (run.current && !paused) steer(run.current, dir);
  }
  return (
    <section aria-label="La biblioteca sospesa" className="library-voyage">
      <canvas
        ref={surface}
        role="application"
        aria-label="Percorso della biblioteca"
        aria-describedby="run-controls"
        tabIndex={0}
        onKeyDown={(e) => {
          if (["ArrowLeft", "ArrowRight", "KeyA", "KeyD"].includes(e.code)) {
            e.preventDefault();
            if (!e.repeat)
              move(["ArrowLeft", "KeyA"].includes(e.code) ? -1 : 1);
          }
        }}
        onPointerDown={(e) => {
          if (!paused && e.isPrimary && e.button === 0) {
            startX.current = e.clientX;
            e.currentTarget.setPointerCapture(e.pointerId);
          }
        }}
        onPointerMove={(e) => {
          if (!e.isPrimary || startX.current === null) return;
          const dx = e.clientX - startX.current;
          if (
            Math.abs(dx) >= Math.max(24, e.currentTarget.clientWidth * 0.15)
          ) {
            move(dx);
            startX.current = e.clientX;
          }
        }}
        onPointerUp={() => {
          startX.current = null;
        }}
        onPointerCancel={() => {
          startX.current = null;
        }}
      />
      <header className="voyage-hud">
        <div>
          <strong>Biblioteca sospesa</strong>
          <small>
            {hud.meters} m · {hud.stars} stelle
          </small>
        </div>
        <div className="text-right">
          <strong>{hud.points}</strong>
          <small>punti</small>
        </div>
      </header>
      {!hud.lost && (
        <>
          <div className="voyage-feedback" aria-live="polite">
            {hud.notice || hud.power}
          </div>
          <div className="voyage-controls">
            <button aria-label="Corsia a sinistra" onClick={() => move(-1)}>
              ←
            </button>
            <div id="run-controls">
              {hud.meters < 35
                ? "Scorri o usa le frecce"
                : `Corsia ${hud.lane + 2} di 3`}
            </div>
            <button aria-label="Corsia a destra" onClick={() => move(1)}>
              →
            </button>
          </div>
        </>
      )}
      {hud.lost && (
        <div className="voyage-end">
          <div>
            <small>Ostacolo: {hud.notice}</small>
            <h3>Corsa interrotta</h3>
            <p>
              {hud.points} punti · {hud.meters} m
            </p>
            <p>Record della sessione: {best.current}</p>
            <button autoFocus onClick={() => replay((v) => v + 1)}>
              Rigioca
            </button>
          </div>
        </div>
      )}
    </section>
  );
}
