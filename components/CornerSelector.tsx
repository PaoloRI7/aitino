import React, { useState, useRef, useEffect } from 'react';
import type { Point } from '../types';

interface CornerSelectorProps {
  imageUrl: string;
  onConfirm: (points: Point[]) => void;
  onCancel: () => void;
}

export const CornerSelector: React.FC<CornerSelectorProps> = ({ imageUrl, onConfirm, onCancel }) => {
  const [points, setPoints] = useState<Point[]>([]);
  const imageRef = useRef<HTMLImageElement>(null);
  const draggingPointIndexRef = useRef<number | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [isShaking, setIsShaking] = useState(false);

  const getPointFromEvent = (e: React.PointerEvent<HTMLElement>): Point | null => {
    if (!imageRef.current) return null;
    const rect = imageRef.current.getBoundingClientRect();
    const scaleX = imageRef.current.naturalWidth / rect.width;
    const scaleY = imageRef.current.naturalHeight / rect.height;

    const x = (e.clientX - rect.left) * scaleX;
    const y = (e.clientY - rect.top) * scaleY;

    const clampedX = Math.max(0, Math.min(x, imageRef.current.naturalWidth));
    const clampedY = Math.max(0, Math.min(y, imageRef.current.naturalHeight));

    return { x: clampedX, y: clampedY };
  };

  const handleContainerPointerDown = (e: React.PointerEvent<HTMLDivElement>) => {
    if (points.length < 4 && draggingPointIndexRef.current === null) {
      const point = getPointFromEvent(e);
      if (point) {
        setPoints(prev => [...prev, point]);
        if (error) setError(null);
      }
    }
  };

  const handlePointPointerDown = (e: React.PointerEvent<HTMLDivElement>, index: number) => {
    e.stopPropagation();
    draggingPointIndexRef.current = index;
    document.body.style.cursor = 'grabbing';
  };

  const handleContainerPointerMove = (e: React.PointerEvent<HTMLDivElement>) => {
    if (draggingPointIndexRef.current === null) return;

    const point = getPointFromEvent(e);
    if (point) {
      setPoints(prevPoints => {
        const newPoints = [...prevPoints];
        if (draggingPointIndexRef.current !== null) {
          newPoints[draggingPointIndexRef.current] = point;
        }
        return newPoints;
      });
    }
  };

  const handleContainerPointerUp = () => {
    if (draggingPointIndexRef.current !== null) {
      draggingPointIndexRef.current = null;
      document.body.style.cursor = 'default';
    }
  };

  const handleReset = () => {
    setPoints([]);
    setError(null);
  };

  const handleConfirmClick = () => {
    if (points.length !== 4) {
      setError('Per favore, seleziona tutti e 4 gli angoli prima di confermare.');
      setIsShaking(true);
      setTimeout(() => setIsShaking(false), 500);
      return;
    }
    console.log('[CORNER_SELECTOR] Punti selezionati:', points);
    console.log('[CORNER_SELECTOR] Dimensioni immagine naturale:', {
      width: imageRef.current?.naturalWidth,
      height: imageRef.current?.naturalHeight
    });
    onConfirm(points);
  };

  const getPointStyle = (point: Point): React.CSSProperties => {
    if (!imageRef.current?.naturalWidth) return { display: 'none' };
    const rect = imageRef.current.getBoundingClientRect();
    const scaleX = rect.width / imageRef.current.naturalWidth;
    const scaleY = rect.height / imageRef.current.naturalHeight;

    return {
      left: `${point.x * scaleX}px`,
      top: `${point.y * scaleY}px`,
      transform: 'translate(-50%, -50%)',
    };
  };

  useEffect(() => {
    if (error) {
      const timer = setTimeout(() => setError(null), 3000);
      return () => clearTimeout(timer);
    }
  }, [error]);

  useEffect(() => {
    return () => {
      document.body.style.cursor = 'default';
    };
  }, []);

  return (
    <div
      className="fixed inset-0 bg-black z-[9999] flex flex-col overflow-hidden"
      onPointerMove={handleContainerPointerMove}
      onPointerUp={handleContainerPointerUp}
      onPointerLeave={handleContainerPointerUp}
    >
      {/* Area immagine */}
      <div className="flex-1 flex items-center justify-center p-4 overflow-hidden min-w-0 min-h-0">
        <div
          className="relative w-full h-full min-w-0 min-h-0"
          onPointerDown={handleContainerPointerDown}
        >
          <img
            ref={imageRef}
            src={imageUrl}
            alt="Seleziona angoli"
            className={`w-full h-full object-contain select-none ${
              points.length < 4 ? 'cursor-crosshair' : 'cursor-default'
            }`}
            draggable={false}
          />

          {/* Punti selezionati */}
          {points.map((p, i) => (
            <div
              key={i}
              onPointerDown={(e) => handlePointPointerDown(e, i)}
              className="absolute w-6 h-6 bg-green-500 border-3 border-white rounded-full cursor-grab active:cursor-grabbing shadow-lg touch-none"
              style={getPointStyle(p)}
            >
              <span className="absolute -top-8 left-1/2 transform -translate-x-1/2 text-white text-sm font-bold bg-black bg-opacity-50 px-2 py-1 rounded">
                {i + 1}
              </span>
            </div>
          ))}

          {points.length === 4 && imageRef.current?.naturalWidth && (
            <svg className="absolute inset-0 w-full h-full pointer-events-none">
              <polygon
                points={points
                  .map(p => {
                    if (!imageRef.current) return '';
                    const rect = imageRef.current.getBoundingClientRect();
                    const scaleX = rect.width / imageRef.current.naturalWidth;
                    const scaleY = rect.height / imageRef.current.naturalHeight;
                    return `${p.x * scaleX} ${p.y * scaleY}`;
                  })
                  .join(' ')}
                className="fill-green-500/20 stroke-green-400 stroke-2"
              />
            </svg>
          )}
        </div>
      </div>

      {/* Barra controlli - altezza fissa */}
      <div className="h-1/4 bg-gray-900 border-t border-gray-700 flex flex-col justify-center p-4">
        <div className="text-center mb-3">
          <p className="text-white text-base font-semibold">
            Seleziona i 4 angoli della pagina ({points.length}/4)
          </p>
        </div>
        {error && (
          <div
            className="bg-red-500 text-white text-sm font-bold py-2 px-3 rounded-lg mb-3 text-center"
            role="alert"
          >
            {error}
          </div>
        )}
        <div className="flex gap-3 w-full max-w-2xl mx-auto">
          <button
            onClick={onCancel}
            className="flex-1 bg-gray-600 hover:bg-gray-700 text-white py-3 px-4 rounded-lg text-sm font-medium shadow-lg transition-colors"
          >
            Annulla
          </button>
          <button
            onClick={handleReset}
            className="flex-1 bg-yellow-600 hover:bg-yellow-700 text-white py-3 px-4 rounded-lg text-sm font-medium shadow-lg transition-colors"
          >
            Reset
          </button>
          <button
            onClick={handleConfirmClick}
            disabled={points.length !== 4}
            className={`py-3 px-6 rounded-lg text-base font-semibold shadow-lg transition-colors ${
              isShaking ? 'shake' : ''
            } ${
              points.length === 4
                ? 'bg-green-600 hover:bg-green-700 text-white'
                : 'bg-gray-400 text-gray-200 cursor-not-allowed'
            }`}
            style={{ flexGrow: 2 }}
          >
            {points.length === 4
              ? '✓ Conferma Selezione'
              : `Seleziona ${4 - points.length} angoli`}
          </button>
        </div>
      </div>
    </div>
  );
};