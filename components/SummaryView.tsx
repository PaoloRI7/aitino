import React, { useState, useRef, useCallback, useEffect } from 'react';
import { AudioPlayer } from './AudioPlayer';
import { CheckIcon, HighlightIcon, Trash2Icon } from './IconComponents';
import type { Point } from '../types';

interface SummaryViewProps {
  summary: string;
  summaryHtml?: string;
  keyPoints: string[];
  onUpdateSummary: (html: string) => void;
}

// Helper per ottenere tutti i nodi di testo da un elemento
const getTextNodes = (node: Node): Node[] => {
    const textNodes: Node[] = [];
    if (node.nodeType === Node.TEXT_NODE) {
        if (node.textContent?.trim()) {
           textNodes.push(node);
        }
    } else {
        for (const child of Array.from(node.childNodes)) {
            textNodes.push(...getTextNodes(child));
        }
    }
    return textNodes;
};


export const SummaryView: React.FC<SummaryViewProps> = ({ summary, summaryHtml, keyPoints, onUpdateSummary }) => {
  const [highlightMode, setHighlightMode] = useState(false);
  const [isHighlighting, setIsHighlighting] = useState(false);
  const [highlightPath, setHighlightPath] = useState<Point[]>([]);
  const summaryRef = useRef<HTMLDivElement>(null);
  const isDrawingRef = useRef(false);

  useEffect(() => {
    // Gestisce il caso in cui l'utente rilascia il mouse fuori dalla finestra
    const handleGlobalPointerUp = () => {
        if (isDrawingRef.current) {
            handlePointerUp();
        }
    };
    window.addEventListener('pointerup', handleGlobalPointerUp);
    return () => {
        window.removeEventListener('pointerup', handleGlobalPointerUp);
    };
  }, []);

  const getPoint = (e: React.PointerEvent<HTMLDivElement>): Point | null => {
    if (!summaryRef.current) return null;
    const rect = summaryRef.current.getBoundingClientRect();
    return {
        x: e.clientX - rect.left,
        y: e.clientY - rect.top,
    };
  };

  const handlePointerDown = (e: React.PointerEvent<HTMLDivElement>) => {
      if (!highlightMode) return;
      isDrawingRef.current = true;
      setIsHighlighting(true);
      const point = getPoint(e);
      if (point) setHighlightPath([point]);
  };

  const handlePointerMove = (e: React.PointerEvent<HTMLDivElement>) => {
      if (!highlightMode || !isDrawingRef.current) return;
      const point = getPoint(e);
      if (point) setHighlightPath(prev => [...prev, point]);
  };

  const handlePointerUp = () => {
      if (!highlightMode || !isDrawingRef.current || highlightPath.length < 2) {
          isDrawingRef.current = false;
          setIsHighlighting(false);
          setHighlightPath([]);
          return;
      }

      isDrawingRef.current = false;

      const summaryElement = summaryRef.current;
      if (!summaryElement) return;

      const rangesToHighlight: Range[] = [];
      const textNodes = getTextNodes(summaryElement);
      const summaryRect = summaryElement.getBoundingClientRect();

      textNodes.forEach(node => {
          if (node.parentElement?.closest('mark')) return;

          const words = node.nodeValue?.match(/\b[\w']+\b/g);
          if (!words) return;

          let startIndex = 0;
          words.forEach(word => {
              const wordIndex = node.nodeValue!.indexOf(word, startIndex);
              if (wordIndex === -1) return;

              const range = document.createRange();
              range.setStart(node, wordIndex);
              range.setEnd(node, wordIndex + word.length);
              startIndex = wordIndex + word.length;

              const wordRects = range.getClientRects();

              for (const rect of Array.from(wordRects)) {
                  const pathIntersects = highlightPath.some(p => {
                      const viewX = p.x + summaryRect.left;
                      const viewY = p.y + summaryRect.top;
                      return viewX >= rect.left && viewX <= rect.right && viewY >= rect.top && viewY <= rect.bottom;
                  });

                  if (pathIntersects) {
                      if (!rangesToHighlight.some(r => r.toString() === range.toString())) {
                           rangesToHighlight.push(range);
                      }
                      break;
                  }
              }
          });
      });

      for (let i = rangesToHighlight.length - 1; i >= 0; i--) {
          const range = rangesToHighlight[i];
          const marker = document.createElement('mark');
          marker.className = 'bg-yellow-200';
          try {
              if (range.startContainer.parentElement?.closest('mark') === null) {
                range.surroundContents(marker);
              }
          } catch (e) {
              console.warn("Impossibile evidenziare il range:", range, e);
          }
      }

      if (rangesToHighlight.length > 0) {
          onUpdateSummary(summaryElement.innerHTML);
      }

      setIsHighlighting(false);
      setHighlightPath([]);
  };
  
  const handleContentClick = useCallback((e: React.MouseEvent<HTMLDivElement>) => {
    if (!highlightMode) return;
    const target = e.target as HTMLElement;

    if (target.tagName === 'MARK' && target.closest('.prose')) {
        const parent = target.parentNode;
        if(parent) {
            target.replaceWith(...target.childNodes);
            parent.normalize(); 
            if (summaryRef.current) {
                onUpdateSummary(summaryRef.current.innerHTML);
            }
        }
    }
  }, [highlightMode, onUpdateSummary]);

  const handleRemoveAllHighlights = useCallback(() => {
    if (!summaryRef.current) return;
    
    const tempDiv = document.createElement('div');
    tempDiv.innerHTML = summaryHtml || summary;

    const marks = tempDiv.querySelectorAll('mark');
    marks.forEach(mark => {
        if(mark.parentNode) {
            mark.replaceWith(...mark.childNodes);
        }
    });
    
    // Normalizza i nodi di testo per unire quelli adiacenti
    tempDiv.normalize();

    onUpdateSummary(tempDiv.innerHTML);
  }, [onUpdateSummary, summary, summaryHtml]);

  const handleHighlightButtonClick = () => {
    setHighlightMode(prev => !prev);
  };

  return (
    <div className="space-y-8 animate-fade-in">
      <div>
        <div className="flex justify-between items-start mb-2">
          <h4 className="text-2xl font-bold text-slate-800">Riassunto Magico</h4>
          <div className="flex items-center gap-2">
            <button
              onClick={handleHighlightButtonClick}
              className={`p-2 rounded-full transition-all duration-300 transform ${highlightMode ? 'bg-yellow-300 text-yellow-800 ring-2 ring-yellow-400 scale-110' : 'bg-slate-100 text-slate-600 hover:bg-slate-200'}`}
              aria-label={highlightMode ? "Disattiva evidenziazioni" : "Attiva modalità evidenziatore"}
            >
              <HighlightIcon className="w-5 h-5"/>
            </button>
            <AudioPlayer text={summary} />
          </div>
        </div>

        
        {highlightMode && (
          <div className="p-3 bg-yellow-50 border border-yellow-200 rounded-lg text-yellow-800 mb-4 animate-fade-in-fast flex flex-col sm:flex-row items-center justify-between gap-3">
            <div className="text-sm text-center sm:text-left">
                <p className="font-semibold">Modalità evidenziatore attiva.</p>
                <p>Trascina sul testo per evidenziare. Clicca su un'area evidenziata per rimuoverla.</p>
            </div>
             <div className="flex items-center gap-2 flex-shrink-0">
                <button 
                  onClick={handleRemoveAllHighlights}
                  className="p-3 bg-yellow-200 text-yellow-800 rounded-full hover:bg-yellow-300 transition-colors"
                  aria-label="Rimuovi tutte le evidenziazioni"
                >
                    <Trash2Icon className="w-5 h-5"/>
                </button>
            </div>
          </div>
        )}

        <div className="relative">
          {isHighlighting && (
            <svg className="absolute top-0 left-0 w-full h-full pointer-events-none z-10">
                <polyline
                    points={highlightPath.map(p => `${p.x},${p.y}`).join(' ')}
                    className="stroke-yellow-400/70"
                    strokeWidth="25"
                    strokeLinecap="round"
                    strokeLinejoin="round"
                    fill="none"
                />
            </svg>
          )}
          <div
            ref={summaryRef}
            onPointerDown={handlePointerDown}
            onPointerMove={handlePointerMove}
            onPointerUp={handlePointerUp}
            onClick={highlightMode ? undefined : handleContentClick}
            className={`prose prose-slate max-w-none text-slate-600 leading-relaxed ${highlightMode ? 'cursor-default touch-none' : ''}`}
            dangerouslySetInnerHTML={{ __html: summaryHtml || (summary || '').replace(/\n\n/g, '</p><p>').replace(/^/, '<p>').replace(/$/, '</p>') }}
          />
        </div>
      </div>
      
      {keyPoints && keyPoints.length > 0 && (
        <div>
            <h5 className="text-xl font-bold text-slate-800 mb-3">Punti Chiave</h5>
            <ul className="space-y-2">
                {keyPoints.map((point, index) => (
                    <li key={index} className="flex items-start">
                        <CheckIcon className="w-5 h-5 text-green-500 mr-3 mt-1 flex-shrink-0" />
                        <span className="text-slate-600">{point}</span>
                    </li>
                ))}
            </ul>
        </div>
      )}

    </div>
  );
};