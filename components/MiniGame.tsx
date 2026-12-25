import { useEffect, useRef, useState } from "react";
import {
  advance,
  BASE_SPEED,
  leap,
  makeRun,
  MAX_SPEED,
  powerInfo,
  ROOMS,
  tips,
  type PowerKind,
  type Run,
} from "./libraryRun";
import { HEIGHT, scenePainter, WIDTH } from "./libraryScene";

function hud(s: Run) {
  return {
    score: s.score,
    distance: s.distance,
    speed: s.speed,
    passed: s.passed,
    chain: s.chain,
    result: s.result,
    stars: s.stars,
    crash: s.crash,
    room: s.room,
    shield: s.shield,
    slow: s.slow,
    combo: s.combo,
    lastPower: s.lastPower as PowerKind | null,
    powerTime: s.powerTime,
    time: s.time,
  };
}

function Chip({ children }: { children: React.ReactNode }) {
  return (
    <span className="rounded-full bg-white/10 px-3 py-0.5 text-amber-200">
      {children}
    </span>
  );
}

export function MiniGame({ paused = false }: { paused?: boolean }) {
  const surface = useRef<HTMLCanvasElement>(null),
    current = useRef<Run | null>(null),
    pausedRef = useRef(paused);
  pausedRef.current = paused;
  const [round, replay] = useState(0),
    [display, setDisplay] = useState(() => hud(makeRun())),
    [best, setBest] = useState(0);
  useEffect(() => {
    const canvas = surface.current!,
      ctx = canvas.getContext("2d");
    if (!ctx) return;
    const dpr = Math.min(2, window.devicePixelRatio || 1);
    canvas.width = WIDTH * dpr;
    canvas.height = HEIGHT * dpr;
    ctx.scale(dpr, dpr);
    const paint = scenePainter(
      ctx,
      window.matchMedia("(prefers-reduced-motion: reduce)").matches,
    );
    const run = makeRun();
    current.current = run;
    setDisplay(hud(run));
    canvas.focus({ preventScroll: true });
    let last = 0,
      lastUi = 0,
      raf = 0;
    function tick(now: number) {
      if (last && !document.hidden && !pausedRef.current)
        advance(run, (now - last) / 1000);
      last = now;
      paint(run);
      if (now - lastUi > 100 || run.result !== "running") {
        lastUi = now;
        setDisplay(hud(run));
      }
      if (run.result === "running") raf = requestAnimationFrame(tick);
      else setBest((v) => Math.max(v, run.score));
    }
    function resetClock() {
      last = 0;
    }
    document.addEventListener("visibilitychange", resetClock);
    raf = requestAnimationFrame(tick);
    return () => {
      cancelAnimationFrame(raf);
      current.current = null;
      document.removeEventListener("visibilitychange", resetClock);
    };
  }, [round]);
  const act = () => {
    if (current.current) leap(current.current);
  };
  const speedPct = Math.min(
    100,
    (100 * (display.speed - BASE_SPEED)) / (MAX_SPEED - BASE_SPEED),
  );
  const showPowerToast =
    display.lastPower && display.time - display.powerTime < 1.8;
  return (
    <section
      aria-label="La biblioteca sospesa"
      className="relative overflow-hidden rounded-2xl bg-[#172e3b] text-[#ffefd0] shadow-lg"
    >
      <div className="flex justify-between items-center gap-3 px-4 py-3">
        <div>
          <p className="text-xs uppercase tracking-widest text-teal-200">
            La biblioteca sospesa · livello {display.room + 1}
          </p>
          <h3 className="font-bold text-xl">{ROOMS[display.room]}</h3>
        </div>
        <p className="text-right tabular-nums">
          <strong>{display.score} pt</strong>
          <br />
          <small>
            {Math.round(display.distance)} m · {display.passed} ostacoli
          </small>
        </p>
      </div>
      <canvas
        ref={surface}
        tabIndex={0}
        role="button"
        aria-label="Salta sulla pista"
        aria-describedby="run-controls"
        onPointerDown={(e) => {
          if (e.isPrimary && e.button === 0) {
            e.currentTarget.focus({ preventScroll: true });
            act();
          }
        }}
        onKeyDown={(e) => {
          if (["Space", "ArrowUp", "Enter"].includes(e.code)) {
            e.preventDefault();
            if (!e.repeat) act();
          }
        }}
        className="block w-full aspect-[720/306] touch-manipulation cursor-pointer focus-visible:outline-amber-400 focus-visible:-outline-offset-4"
      />
      <div className="h-1.5 bg-slate-700">
        <div
          className="h-full bg-gradient-to-r from-teal-400 to-amber-300 transition-[width] duration-150"
          style={{ width: `${speedPct}%` }}
        />
      </div>
      <div className="p-4 text-sm space-y-2">
        <p
          id="run-controls"
          className={display.result === "running" ? "" : "sr-only"}
        >
          <strong>Tocco o spazio per saltare. Due per il doppio salto.</strong>
        </p>
        <div className="flex flex-wrap items-center gap-2 min-h-[1.5rem]">
          {display.chain > 1 && <Chip>Serie ×{Math.min(display.chain, 4)}</Chip>}
          {display.shield > 0 && (
            <Chip>🛡 Scudo {display.shield.toFixed(1)}s</Chip>
          )}
          {display.slow > 0 && <Chip>⏳ Tempo lento</Chip>}
          {display.combo > 0 && <Chip>✦ Punti ×2</Chip>}
          {showPowerToast && (
            <span className="text-teal-100">{powerInfo[display.lastPower!].tip}</span>
          )}
        </div>
        {display.result === "running" && (
          <p className="text-teal-100">
            {display.chain > 1
              ? `Serie di ${display.chain} stelle · bonus ×${Math.min(display.chain, 4)}`
              : "Corri all’infinito: la velocità cresce e gli ostacoli cambiano. Raccogli i potenziamenti in volo; le stelle in serie valgono di più."}
          </p>
        )}
        <p className="text-xs text-teal-300 tabular-nums">
          Velocità {Math.round(display.speed)} · record sessione {best} pt
        </p>
      </div>
      {display.result !== "running" && (
        <div className="absolute inset-0 flex items-center justify-center bg-slate-950/70 p-4">
          <div
            role="status"
            className="w-full max-w-sm rounded-2xl border border-teal-700 bg-[#172e3b] p-5 text-center shadow-xl"
          >
            <strong className="text-lg">Corsa interrotta</strong>
            <p className="mt-1 text-sm text-teal-100">
              {display.crash ? tips[display.crash] : ""}
            </p>
            <p className="mt-2 tabular-nums">
              {display.score} punti · {Math.round(display.distance)} m ·{" "}
              {display.stars} stelle
            </p>
            <small className="mt-1 block text-teal-300">
              Record della sessione: {best} punti
            </small>
            <button
              className="mt-4 rounded-full bg-amber-300 px-6 py-2 font-bold text-slate-950"
              onClick={() => replay((v) => v + 1)}
            >
              Rigioca
            </button>
          </div>
        </div>
      )}
    </section>
  );
}
