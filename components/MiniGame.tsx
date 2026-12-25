import { useEffect, useRef, useState } from "react";
import { dinoAitino } from "../assets/images";
import { advance, leap, makeRun, ROOMS, tips, type Run } from "./libraryRun";
import { HEIGHT, scenePainter, WIDTH } from "./libraryScene";

function hud(s: Run) {
  return {
    score: s.score,
    chain: s.chain,
    passed: s.passed,
    room: s.room,
    result: s.result,
    stars: s.stars,
    crash: s.crash,
    total: s.gates.length,
  };
}
export function MiniGame() {
  const surface = useRef<HTMLCanvasElement>(null),
    current = useRef<Run | null>(null);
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
    const image = new Image();
    image.src = dinoAitino;
    const paint = scenePainter(
      ctx,
      image,
      window.matchMedia("(prefers-reduced-motion: reduce)").matches,
    );
    const run = makeRun();
    current.current = run;
    setDisplay(hud(run));
    canvas.focus({ preventScroll: true });
    let last = 0,
      raf = 0;
    function tick(now: number) {
      const score = run.score;
      if (last && !document.hidden) advance(run, (now - last) / 1000);
      last = now;
      paint(run);
      if (score !== run.score || run.result !== "running") setDisplay(hud(run));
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
  return (
    <section
      aria-label="La biblioteca sospesa"
      className="overflow-hidden rounded-2xl bg-[#172e3b] text-[#ffefd0] shadow-lg"
    >
      <div className="flex justify-between items-center gap-3 px-4 py-3">
        <div>
          <p className="text-xs uppercase tracking-widest text-teal-200">
            La biblioteca sospesa · {display.room + 1}/3
          </p>
          <h3 className="font-bold text-xl">{ROOMS[display.room]}</h3>
        </div>
        <p className="text-right tabular-nums">
          <strong>{display.score} pt</strong>
          <br />
          <small>
            {display.passed}/{display.total} varchi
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
      <div className="h-1 bg-slate-700">
        <div
          className="h-full bg-amber-300"
          style={{ width: `${(100 * display.passed) / display.total}%` }}
        />
      </div>
      <div className="p-4 text-sm">
        <p
          id="run-controls"
          className={display.result === "running" ? "" : "sr-only"}
        >
          <strong>Tocco o spazio per saltare. Due per il doppio salto.</strong>
        </p>
        {display.result === "running" ? (
          <p className="mt-1 text-teal-100">
            {display.chain > 1
              ? `Serie di ${display.chain} stelle · bonus ×${Math.min(display.chain, 4)}`
              : "Supera le tre sale. Le stelle in serie valgono di più; sotto le lanterne puoi passare senza saltare."}
          </p>
        ) : (
          <div className="flex flex-wrap items-center justify-between gap-3">
            <div role="status">
              <strong>
                {display.result === "won"
                  ? "Biblioteca attraversata!"
                  : "Corsa interrotta"}
              </strong>
              <p>
                {display.crash
                  ? tips[display.crash]
                  : `${display.stars} stelle raccolte su ${display.total}.`}
              </p>
              <small>Record della sessione: {best} punti</small>
            </div>
            <button
              className="rounded-full bg-amber-300 px-5 py-2 font-bold text-slate-950"
              onClick={() => replay((v) => v + 1)}
            >
              Rigioca
            </button>
          </div>
        )}
      </div>
    </section>
  );
}
