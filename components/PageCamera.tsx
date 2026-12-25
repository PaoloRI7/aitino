import { useEffect, useRef, useState } from "react";
import { pageOutline } from "../services/pageOutline";
import type { Point } from "../types";

interface Props {
  onClose(): void;
  onImport(): void;
  onCapture(file: File, outline?: Point[]): void;
}

export function PageCamera({ onClose, onImport, onCapture }: Props) {
  const dialog = useRef<HTMLDialogElement>(null),
    video = useRef<HTMLVideoElement>(null);
  const active = useRef(false),
    capturing = useRef(false);
  const [points, setPoints] = useState<Point[] | null>(null);
  const [ready, setReady] = useState(false),
    [error, setError] = useState("");
  const [ratio, setRatio] = useState(4 / 3);
  useEffect(() => {
    let disposed = false,
      stream: MediaStream | undefined,
      timer: number | undefined;
    active.current = true;
    dialog.current?.showModal();
    async function start() {
      try {
        stream = await navigator.mediaDevices.getUserMedia({
          audio: false,
          video: {
            facingMode: { ideal: "environment" },
            width: { ideal: 1600 },
            height: { ideal: 1200 },
          },
        });
        if (disposed) {
          stream.getTracks().forEach((t) => t.stop());
          return;
        }
        const el = video.current!;
        el.srcObject = stream;
        await el.play();
        if (disposed) return;
        const sample = document.createElement("canvas");
        const scan = () => {
          if (el.readyState < 2 || !el.videoWidth || document.hidden) return;
          setReady(true);
          setRatio(el.videoWidth / el.videoHeight);
          setPoints(pageOutline(el, el.videoWidth, el.videoHeight, sample));
        };
        scan();
        timer = window.setInterval(scan, 250);
      } catch {
        if (!disposed)
          setError(
            "Fotocamera non disponibile. Consenti l’accesso dal browser oppure scegli una foto.",
          );
      }
    }
    void start();
    return () => {
      disposed = true;
      active.current = false;
      clearInterval(timer);
      stream?.getTracks().forEach((t) => t.stop());
    };
  }, []);

  function capture() {
    const el = video.current;
    if (!el?.videoWidth || capturing.current) return;
    capturing.current = true;
    const frame = document.createElement("canvas"),
      scale = Math.min(1, 1280 / Math.max(el.videoWidth, el.videoHeight));
    frame.width = Math.round(el.videoWidth * scale);
    frame.height = Math.round(el.videoHeight * scale);
    frame.getContext("2d")!.drawImage(el, 0, 0, frame.width, frame.height);
    const corners = pageOutline(frame, frame.width, frame.height);
    frame.toBlob(
      (blob) => {
        capturing.current = false;
        if (!active.current) return;
        if (blob)
          onCapture(
            new File([blob], "pagina.jpg", { type: "image/jpeg" }),
            corners ?? undefined,
          );
        else
          setError(
            "Scatto non riuscito. Chiudi e riprova oppure scegli una foto.",
          );
      },
      "image/jpeg",
      0.94,
    );
  }
  return (
    <dialog
      ref={dialog}
      onCancel={onClose}
      aria-labelledby="camera-title"
      className="m-auto rounded-3xl bg-slate-900 text-white p-5 w-[min(96vw,42rem)] backdrop:bg-slate-950/80"
    >
      <h2 id="camera-title" className="font-bold text-xl">
        Inquadra una pagina
      </h2>
      <p role="status" className="text-sm my-2 text-teal-100">
        {error ||
          (!ready
            ? "Apertura della fotocamera…"
            : points
              ? "Bordi trovati. Puoi scattare."
              : "Inquadra tutto il foglio su uno sfondo a contrasto. Puoi anche scattare e rifinire dopo.")}
      </p>
      <div
        className="relative mx-auto overflow-hidden rounded-xl bg-black"
        style={{ aspectRatio: ratio, width: `min(100%, ${ratio * 52}dvh)` }}
      >
        <video
          ref={video}
          playsInline
          muted
          className="absolute inset-0 w-full h-full"
        />
        {points && (
          <svg
            aria-hidden="true"
            viewBox="0 0 1 1"
            preserveAspectRatio="none"
            className="absolute inset-0 h-full w-full"
          >
            <polygon
              points={points.map((p) => `${p.x},${p.y}`).join(" ")}
              fill="#2dd4bf33"
              stroke="#5eead4"
              strokeWidth="3"
              vectorEffect="non-scaling-stroke"
            />
          </svg>
        )}
      </div>
      <div className="mt-4 flex flex-wrap justify-center gap-3">
        <button onClick={onClose} className="px-3 py-2">
          Annulla
        </button>
        <button onClick={onImport} className="rounded-full border px-4 py-2">
          Scegli foto
        </button>
        <button
          onClick={capture}
          disabled={!ready || !!error}
          className="rounded-full bg-teal-300 px-6 py-2 text-slate-900 font-bold disabled:opacity-40"
        >
          Scatta
        </button>
      </div>
    </dialog>
  );
}
