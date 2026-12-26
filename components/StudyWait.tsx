import { lazy, Suspense, useEffect, useRef, useState } from "react";
import { AiTinoCharacter } from "./AiTinoCharacter";

const Runner = lazy(() =>
  import("./MiniGame").then((m) => ({ default: m.MiniGame })),
);

export function StudyWait({
  ready,
  onOpen,
  initiallyPlaying = false,
}: {
  ready: boolean;
  onOpen(): void;
  initiallyPlaying?: boolean;
}) {
  const [playing, setPlaying] = useState(initiallyPlaying);
  const [dismissed, setDismissed] = useState(false);
  // Un nuovo ciclo di elaborazione ripropone la domanda a fine lavoro.
  useEffect(() => {
    if (!ready) setDismissed(false);
  }, [ready]);
  const blocked = ready && playing && !dismissed;
  const readyDialog = useRef<HTMLDialogElement>(null);
  useEffect(() => {
    const dialog = readyDialog.current;
    if (!blocked || !dialog) return;
    dialog.showModal();
    return () => dialog.close();
  }, [blocked]);
  return (
    <section className={`flex-1 overflow-auto bg-teal-50 ${playing ? 'px-2 py-1' : 'p-4 sm:p-8'}`}>
      <div className="mx-auto max-w-2xl overflow-hidden rounded-3xl border border-teal-200 bg-white shadow-lg">
        <div hidden={playing} className="bg-teal-950 px-6 py-3 text-xs tracking-widest font-bold uppercase text-teal-100">
          Il laboratorio di AiTino
        </div>
        <div className={playing ? 'p-1 text-center' : 'p-5 sm:p-8'}>
          <div className={playing ? 'sr-only' : 'flex flex-wrap items-center gap-5'}>
            {!playing && (
              <AiTinoCharacter
                variant="book"
                size={140}
                title="AiTino legge il suo libro"
                className="shrink-0"
              />
            )}
            <div role="status" className="flex-1 min-w-[12rem]">
              <span className="text-xs font-bold uppercase tracking-widest text-teal-700">
                {ready ? "Materiale pronto" : "Elaborazione in corso"}
              </span>
              <h2 className="mt-1 text-2xl sm:text-3xl font-bold text-teal-950">
                {ready ? "È ora di studiare!" : "AiTino prepara la tua lezione"}
              </h2>
              <p className="mt-2 text-slate-600">
                {ready
                  ? "Il tuo materiale è pronto da aprire."
                  : "Dalle tue pagine nasceranno un riassunto, le flashcard e un quiz."}
              </p>
            </div>
          </div>
          {!ready && !playing && (
            <div aria-hidden="true" className="mt-5 flex gap-1.5">
              {[0, 1, 2].map((i) => (
                <span
                  key={i}
                  style={{ animationDelay: `${i * 200}ms` }}
                  className="h-1.5 w-10 rounded-full bg-teal-500 motion-safe:animate-pulse"
                />
              ))}
            </div>
          )}
          {ready && !playing && (
            <button
              onClick={onOpen}
              className="mt-4 rounded-full bg-teal-800 px-6 py-3 font-bold text-white"
            >
              Apri il materiale
            </button>
          )}
          <div className={playing ? '' : 'mt-6 border-t border-teal-100 pt-5'}>
            {playing ? (
              <>
                <Suspense fallback={<p>Preparo la pista…</p>}>
                  <Runner paused={blocked} />
                </Suspense>
                <button
                  onClick={() => setPlaying(false)}
                  className="min-h-11 underline font-semibold text-teal-800"
                >
                  Esci dal gioco
                </button>
              </>
            ) : (
              <>
                <h3 className="font-bold text-teal-950">
                  Una partita mentre aspetti?
                </h3>
                <p className="mb-3 text-sm text-slate-600">
                  La biblioteca sospesa non finisce mai: corri, raccogli stelle e
                  potenziamenti. L’AI continua in ogni caso.
                </p>
                <button
                  onClick={() => setPlaying(true)}
                  className="rounded-full bg-amber-300 text-slate-950 px-6 py-3 font-bold hover:bg-amber-200"
                >
                  Gioca mentre aspetti
                </button>
              </>
            )}
          </div>
        </div>
      </div>
      {blocked && (
          <dialog
            ref={readyDialog}
            onCancel={event => event.preventDefault()}
            aria-labelledby="study-ready-title"
            className="m-auto w-[calc(100%-2rem)] max-w-md rounded-3xl bg-white p-6 text-center shadow-2xl backdrop:bg-slate-950/70"
          >
            <div className="flex justify-center">
              <AiTinoCharacter variant="wand" size={120} />
            </div>
            <h2
              id="study-ready-title"
              className="mt-2 text-2xl font-bold text-teal-950"
            >
              AiTino ha finito!
            </h2>
            <p className="mt-2 text-slate-600">
              Il tuo materiale di studio è pronto. Vuoi andare allo studio o
              continuare a giocare?
            </p>
            <div className="mt-5 flex flex-col gap-2">
              <button
                onClick={onOpen}
                className="rounded-full bg-teal-800 px-6 py-3 font-bold text-white"
              >
                Vai allo studio
              </button>
              <button
                onClick={() => setDismissed(true)}
                className="rounded-full bg-amber-300 px-6 py-3 font-bold text-slate-950"
              >
                Continua a giocare
              </button>
            </div>
          </dialog>
      )}
    </section>
  );
}
