import React, { useEffect, useMemo, useRef, useState } from "react";
import type { Point } from "../types";
import { validCorners } from "../services/imageProcessor";

interface CornerSelectorProps {
  imageUrl: string;
  initialPoints: Point[];
  onConfirm: (points: Point[]) => void;
  onCancel: () => void;
}

type Box = { left: number; top: number; width: number; height: number };

export const CornerSelector: React.FC<CornerSelectorProps> = ({
  imageUrl,
  initialPoints,
  onConfirm,
  onCancel,
}) => {
  // Punti in coordinate IMMAGINE (pixel del bitmap passato al processor)
  const [points, setPoints] = useState<Point[]>(initialPoints);
  const [error, setError] = useState<string | null>(null);
  const [isShaking, setIsShaking] = useState(false);

  // Riferimenti
  const containerRef = useRef<HTMLDivElement>(null);
  const imageRef = useRef<HTMLImageElement>(null);
  const svgRef = useRef<SVGSVGElement>(null);
  const draggingIndexRef = useRef<number | null>(null);

  // Dimensioni naturali (bitmap reale)
  const [naturalSize, setNaturalSize] = useState<{ w: number; h: number }>({ w: 0, h: 0 });

  // Rettangolo della VERA immagine renderizzata dentro all'elemento <img> con object-contain
  // (offset + size relativi al container)
  const [renderedBox, setRenderedBox] = useState<Box>({ left: 0, top: 0, width: 0, height: 0 });

  // ---------------------------------------------------------------------------
  // Calcolo del "rendered image box" per object-fit: contain
  // ---------------------------------------------------------------------------
  const computeRenderedBox = () => {
    const cont = containerRef.current;
    const img = imageRef.current;
    if (!cont || !img) return;

    // Leggi rect del container (l'elemento <img> con object-contain riempie il container,
    // ma la bitmap visibile è centrata dentro con margini: dobbiamo calcolare quella)
    const cr = cont.getBoundingClientRect();

    const boxW = cr.width;
    const boxH = cr.height;
    const natW = naturalSize.w || img.naturalWidth;
    const natH = naturalSize.h || img.naturalHeight;

    if (!boxW || !boxH || !natW || !natH) {
      setRenderedBox({ left: 0, top: 0, width: 0, height: 0 });
      return;
    }

    // object-fit: contain => scala = min(boxW/natW, boxH/natH)
    const scale = Math.min(boxW / natW, boxH / natH);
    const renderW = natW * scale;
    const renderH = natH * scale;

    // object-position: center (default) => centriamo
    const offsetLeft = (boxW - renderW) / 2;
    const offsetTop = (boxH - renderH) / 2;

    // Posizionamento relativo al container
    setRenderedBox({
      left: offsetLeft,
      top: offsetTop,
      width: renderW,
      height: renderH,
    });
  };

  // onload immagine: prendo dimensioni naturali e calcolo il rendered box
  const onImageLoad = () => {
    const img = imageRef.current;
    if (!img) return;
    setNaturalSize({ w: img.naturalWidth, h: img.naturalHeight });
    // usa rAF per leggere layout stabilizzato
    requestAnimationFrame(() => computeRenderedBox());
  };

  // Osserva resize del container / img / parent
  useEffect(() => {
    const cont = containerRef.current;
    const img = imageRef.current;
    if (!cont) return;

    const obs = new ResizeObserver(() => requestAnimationFrame(() => computeRenderedBox()));
    obs.observe(cont);
    if (img) obs.observe(img);
    if (cont.parentElement) obs.observe(cont.parentElement);
    return () => obs.disconnect();
  }, []);

  // Fallback + viewport visuale (zoom/toolbar)
  useEffect(() => {
    const handler = () => requestAnimationFrame(() => computeRenderedBox());
    window.addEventListener("resize", handler, { passive: true });
    window.addEventListener("scroll", handler, { passive: true });
    const vv = (window as any).visualViewport as VisualViewport | undefined;
    if (vv) {
      vv.addEventListener("resize", handler);
      vv.addEventListener("scroll", handler);
    }
    return () => {
      window.removeEventListener("resize", handler);
      window.removeEventListener("scroll", handler);
      if (vv) {
        vv.removeEventListener("resize", handler);
        vv.removeEventListener("scroll", handler);
      }
    };
  }, []);

  // Reset punti quando cambia immagine
  useEffect(() => {
    setPoints(initialPoints);
    setError(null);
    // renderedBox ricalcolato a onload
  }, [imageUrl, initialPoints]);

  // ---------------------------------------------------------------------------
  // Mapping coordinate: eventi -> coordinate IMMAGINE usando SVG CTM
  // ---------------------------------------------------------------------------
  const eventToImagePoint = (ev: React.PointerEvent | PointerEvent): Point | null => {
    const svg = svgRef.current;
    const cont = containerRef.current;
    if (!svg || !cont || !naturalSize.w || !naturalSize.h) return null;

    // Verifica click dentro al renderedBox (in px container)
    const cr = cont.getBoundingClientRect();
    const xInCont = ev.clientX - cr.left;
    const yInCont = ev.clientY - cr.top;

    if (
      xInCont < renderedBox.left ||
      xInCont > renderedBox.left + renderedBox.width ||
      yInCont < renderedBox.top ||
      yInCont > renderedBox.top + renderedBox.height
    ) {
      return null;
    }

    // Usa CTM dello SVG per convertire schermo -> spazio SVG (== spazio immagine grazie al viewBox)
    const ctm = svg.getScreenCTM();
    if (!ctm) return null;
    const inv = ctm.inverse();
    const p = new DOMPoint(ev.clientX, ev.clientY).matrixTransform(inv);

    // Clamp nei limiti dell'immagine
    const x = Math.max(0, Math.min(p.x, naturalSize.w));
    const y = Math.max(0, Math.min(p.y, naturalSize.h));
    return { x, y };
  };

  // Distanza al quadrato in coordinate immagine
  const dist2 = (a: Point, b: Point) => {
    const dx = a.x - b.x;
    const dy = a.y - b.y;
    return dx * dx + dy * dy;
  };

  // Raggio "hit" ~10px schermo convertito in unità immagine
  const handleRadiusImageUnits = useMemo(() => {
    if (!naturalSize.w || !renderedBox.width) return 10;
    const pxToImg = naturalSize.w / renderedBox.width;
    return 22 * pxToImg;
  }, [naturalSize.w, renderedBox.width]);

  const pickHandleIndex = (ev: React.PointerEvent | PointerEvent): number | null => {
    const p = eventToImagePoint(ev);
    if (!p) return null;
    const r2 = handleRadiusImageUnits * handleRadiusImageUnits;
    for (let i = 0; i < points.length; i++) {
      if (dist2(points[i], p) <= r2) return i;
    }
    return null;
  };

  // ---------------------------------------------------------------------------
  // Pointer handlers sull'SVG
  // ---------------------------------------------------------------------------
  const onSvgPointerDown = (e: React.PointerEvent<SVGSVGElement>) => {
    // ricalcolo subito per safety in caso di layout shift
    computeRenderedBox();

    const picked = pickHandleIndex(e);
    if (picked !== null) {
      draggingIndexRef.current = picked;
      (e.currentTarget as unknown as HTMLElement).setPointerCapture(e.pointerId);
      return;
    }

    if (points.length < 4) {
      const p = eventToImagePoint(e);
      if (!p) return;
      setPoints((prev) => [...prev, p]);
      if (error) setError(null);
    }
  };

  const onSvgPointerMove = (e: React.PointerEvent<SVGSVGElement>) => {
    if (draggingIndexRef.current === null) return;
    computeRenderedBox(); // se ridimensioni finestra durante il drag
    const p = eventToImagePoint(e);
    if (!p) return;
    const index = draggingIndexRef.current;
    setPoints((prev) => {
      const next = prev.slice();
      next[index] = p;
      return next;
    });
  };

  const onSvgPointerUp = (e: React.PointerEvent<SVGSVGElement>) => {
    if (draggingIndexRef.current !== null) {
      try {
        (e.currentTarget as unknown as HTMLElement).releasePointerCapture(e.pointerId);
      } catch {}
      draggingIndexRef.current = null;
    }
  };

  // ---------------------------------------------------------------------------
  // Azioni
  // ---------------------------------------------------------------------------
  const handleConfirm = () => {
    if (points.length !== 4) {
      setError("Seleziona tutti e 4 gli angoli prima di confermare.");
      setIsShaking(true);
      setTimeout(() => setIsShaking(false), 500);
      return;
    }
    if (!validCorners(points)) { setError("I bordi non devono incrociarsi. Sposta i pallini o riparti dalla selezione manuale."); return; }
    onConfirm(points);
  };

  const handleReset = () => {
    setPoints([]);
    setError(null);
  };

  // ---------------------------------------------------------------------------
  // Render
  // ---------------------------------------------------------------------------
  const polygonPoints = useMemo(() => points.map((p) => `${p.x},${p.y}`).join(" "), [points]);

  return (
    <div className="flex flex-col h-full">
      {/* Header - Solo titolo e istruzioni */}
      <div className="flex flex-col items-center gap-2 mb-3">
        <h2 className="text-xl font-bold text-gray-800">Rifinisci gli angoli della pagina</h2>
        <div className="text-sm text-gray-600 text-center bg-blue-50 px-4 py-2 rounded-lg border border-blue-200">
          {points.length === 4 ? 'Trascina i pallini sui bordi del foglio oppure conferma il ritaglio.' : 'Tocca i quattro angoli partendo da quello in alto a sinistra, in senso orario.'}
        </div>
      </div>

      {/* Area di lavoro */}
      <div className="flex-1 flex flex-col justify-end">
        <div
          ref={containerRef}
          className="relative w-full h-full min-h-[320px] overflow-hidden rounded-xl bg-neutral-100"
        >
        {/* L'immagine riempie il container ma col contenuto "contain" */}
        <img
          ref={imageRef}
          src={imageUrl}
          alt="documento"
          className="absolute inset-0 w-full h-full object-contain select-none pointer-events-none"
          onLoad={onImageLoad}
          draggable={false}
        />

        {/* SVG overlay posizionato ESATTAMENTE sopra la bitmap renderizzata (renderedBox) */}
        <svg
          ref={svgRef}
          className="absolute"
          style={{
            left: renderedBox.left,
            top: renderedBox.top,
            width: renderedBox.width,
            height: renderedBox.height,
            pointerEvents: "auto",
            touchAction: "none",
          }}
          // viewBox = dimensioni naturali -> coordinate SVG == coordinate immagine
          viewBox={`0 0 ${naturalSize.w || 1} ${naturalSize.h || 1}`}
          onPointerDown={onSvgPointerDown}
          onPointerMove={onSvgPointerMove}
          onPointerUp={onSvgPointerUp}
          onPointerCancel={onSvgPointerUp}
        >
          {/* Poligono */}
          {points.length >= 2 && (
            <polygon
              points={polygonPoints}
              fill="rgba(16,185,129,0.2)"   // emerald-500/20
              stroke="rgb(16,185,129)"     // emerald-500
              strokeWidth={2}
            />
          )}
          {/* Handles */}
          {points.map((p, idx) => (
            <circle
              key={idx}
              cx={p.x}
              cy={p.y}
              r={Math.max(naturalSize.w, naturalSize.h) / 50}
              fill="white"
              stroke="rgb(16,185,129)"
              strokeWidth={2}
            />
          ))}
        </svg>

        {/* Messaggi di errore */}
        {error && (
          <div className="absolute left-3 bottom-3 px-3 py-2 rounded-md bg-red-50 text-red-700 text-sm shadow">
            {error}
          </div>
        )}
        </div>

        {/* Bottoni in basso - Fissi e molto visibili */}
        <div className="flex flex-col sm:flex-row items-stretch sm:items-center gap-3 mt-4 p-4 bg-white rounded-lg shadow-lg border-2 border-gray-200">
          <button
            onClick={onCancel}
            className="px-4 py-3 rounded-lg bg-gray-100 hover:bg-gray-200 text-gray-700 font-medium flex items-center justify-center gap-2 transition-colors text-base"
            type="button"
          >
            <span className="text-xl">←</span>
            <span>Indietro</span>
          </button>

          <div className="flex-1 flex flex-col sm:flex-row gap-3">
            <button
              onClick={handleReset}
              className="flex-1 px-4 py-3 rounded-lg bg-amber-100 hover:bg-amber-200 text-amber-900 font-medium flex items-center justify-center gap-2 transition-colors text-base border-2 border-amber-300"
              type="button"
            >
              <span className="text-xl">🔄</span>
              <span>Resetta Selezione</span>
            </button>

            <button
              onClick={handleConfirm}
              disabled={points.length !== 4}
              className={`flex-1 px-6 py-3 rounded-lg font-bold flex items-center justify-center gap-2 transition-all text-lg ${
                points.length === 4
                  ? "bg-green-600 hover:bg-green-700 text-white shadow-lg hover:shadow-xl transform hover:scale-105"
                  : "bg-gray-300 text-gray-500 cursor-not-allowed"
              } ${isShaking ? "animate-[shake_0.4s_ease-in-out]" : ""}`}
              type="button"
            >
              {points.length === 4 ? (
                <>
                  <span className="text-2xl">✓</span>
                  <span>Conferma e Continua</span>
                </>
              ) : (
                <>
                  <span className="text-xl">📍</span>
                  <span>Seleziona {4 - points.length} angol{4 - points.length === 1 ? 'o' : 'i'}</span>
                </>
              )}
            </button>
          </div>
        </div>
      </div>
    </div>
  );
};

export default CornerSelector;
