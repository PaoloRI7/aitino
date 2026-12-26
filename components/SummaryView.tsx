import React, { useState, useRef, useCallback, useMemo } from 'react';
import { AudioPlayer } from './AudioPlayer';
import { CheckIcon, HighlightIcon, SaveIcon, Trash2Icon } from './IconComponents';
import type { Point } from '../types';

import { boldParts, cleanSavedSummary, formatSummary } from '../utils/studyFormatting';

interface SummaryViewProps {
  allowAudio: boolean;
  summary: string;
  summaryHtml?: string;
  keyPoints: string[];
  onUpdateSummary: (html: string) => void;
  audioUrl?: string; // URL dell'audio salvato (opzionale)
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


export const SummaryView: React.FC<SummaryViewProps> = ({ summary, summaryHtml, keyPoints, onUpdateSummary, audioUrl, allowAudio }) => {
  const formattedSummary = useMemo(
    () => (summaryHtml && cleanSavedSummary(summaryHtml)) || formatSummary(summary),
    [summary, summaryHtml],
  );
  const [highlightMode, setHighlightMode] = useState(false);
  const [isHighlighting, setIsHighlighting] = useState(false);
  const [highlightPath, setHighlightPath] = useState<Point[]>([]);
  const summaryRef = useRef<HTMLDivElement>(null);
  const stroke = useRef<{ id: number; points: Point[]; drawing: boolean } | null>(null);
  const dragged = useRef(false);
  const resetStroke = () => {
    stroke.current = null;
    setIsHighlighting(false);
    setHighlightPath([]);
  };

  const getPoint = (e: React.PointerEvent<HTMLDivElement>): Point | null => {
    if (!summaryRef.current) return null;
    const rect = summaryRef.current.getBoundingClientRect();
    return {
        x: e.clientX - rect.left,
        y: e.clientY - rect.top,
    };
  };

  const handlePointerDown = (e: React.PointerEvent<HTMLDivElement>) => {
      if (!highlightMode || !e.isPrimary || e.button !== 0) return;
      dragged.current = false;
      const point = getPoint(e);
      if (point) stroke.current = { id: e.pointerId, points: [point], drawing: false };
  };

  const handlePointerMove = (e: React.PointerEvent<HTMLDivElement>) => {
      const active = stroke.current;
      if (!highlightMode || !active || active.id !== e.pointerId) return;
      const point = getPoint(e);
      if (!point) return;
      if (!active.drawing) {
        const dx = Math.abs(point.x - active.points[0].x), dy = Math.abs(point.y - active.points[0].y);
        if (Math.max(dx, dy) < 7) return;
        dragged.current = true;
        if (e.pointerType === 'touch' && dy >= dx) { resetStroke(); return; }
        active.drawing = true;
        e.currentTarget.setPointerCapture(e.pointerId);
        setIsHighlighting(true);
      }
      active.points.push(point);
      setHighlightPath([...active.points]);
  };

  const handlePointerUp = (e: React.PointerEvent<HTMLDivElement>) => {
      const active = stroke.current;
      if (!active || active.id !== e.pointerId) return;
      resetStroke();
      if (!highlightMode || !active.drawing) return;

      const summaryElement = summaryRef.current;
      if (!summaryElement) return;

      const rangesToHighlight: Range[] = [];
      const textNodes = getTextNodes(summaryElement);
      const summaryRect = summaryElement.getBoundingClientRect();

      // Trova tutte le parole che intersecano con il percorso di evidenziazione
      const intersectedWords: { range: Range; wordIndex: number; nodeIndex: number }[] = [];
      
      textNodes.forEach((node, nodeIndex) => {
          if (node.parentElement?.closest('mark')) return;

          // Regex più inclusiva per catturare anche parole molto brevi e articoli
          const words = node.nodeValue?.match(/\b\w+\b|\b[a-zA-ZàáâäèéêëìíîïòóôöùúûüÀÁÂÄÈÉÊËÌÍÎÏÒÓÔÖÙÚÛÜ]+\b/g);
          if (!words) return;

          let startIndex = 0;
          words.forEach((word, wordIndex) => {
              const wordIndexInText = node.nodeValue!.indexOf(word, startIndex);
              if (wordIndexInText === -1) return;

              const range = document.createRange();
              range.setStart(node, wordIndexInText);
              range.setEnd(node, wordIndexInText + word.length);
              startIndex = wordIndexInText + word.length;

              const wordRects = range.getClientRects();

              for (const rect of Array.from(wordRects)) {
                  const pathIntersects = active.points.some(p => {
                      const viewX = p.x + summaryRect.left;
                      const viewY = p.y + summaryRect.top;
                      return viewX >= rect.left && viewX <= rect.right && viewY >= rect.top && viewY <= rect.bottom;
                  });

                  if (pathIntersects) {
                      intersectedWords.push({ range, wordIndex, nodeIndex });
                      break;
                  }
              }
          });
      });

      // Se ci sono parole evidenziate consecutive, includi anche gli spazi tra di esse
      if (intersectedWords.length > 1) {
          // Ordina le parole per posizione nel documento
          intersectedWords.sort((a, b) => {
              if (a.nodeIndex !== b.nodeIndex) return a.nodeIndex - b.nodeIndex;
              return a.wordIndex - b.wordIndex;
          });

          // Crea range estesi che includono gli spazi tra parole consecutive
          for (let i = 0; i < intersectedWords.length - 1; i++) {
              const currentWord = intersectedWords[i];
              const nextWord = intersectedWords[i + 1];
              
              // Se le parole sono nello stesso nodo e consecutive o vicine
              if (currentWord.nodeIndex === nextWord.nodeIndex && 
                  nextWord.wordIndex - currentWord.wordIndex <= 2) {
                  
                  const extendedRange = document.createRange();
                  extendedRange.setStart(currentWord.range.startContainer, currentWord.range.startOffset);
                  extendedRange.setEnd(nextWord.range.endContainer, nextWord.range.endOffset);
                  
                  if (!rangesToHighlight.some(r => r.toString() === extendedRange.toString())) {
                      rangesToHighlight.push(extendedRange);
                  }
              } else {
                  // Aggiungi le singole parole se non sono consecutive
                  if (!rangesToHighlight.some(r => r.toString() === currentWord.range.toString())) {
                      rangesToHighlight.push(currentWord.range);
                  }
              }
          }
          
          // Aggiungi l'ultima parola se non è già inclusa in un range esteso
          const lastWord = intersectedWords[intersectedWords.length - 1];
          if (!rangesToHighlight.some(r => r.toString() === lastWord.range.toString())) {
              rangesToHighlight.push(lastWord.range);
          }
      } else {
          // Se c'è solo una parola, aggiungila normalmente
          intersectedWords.forEach(({ range }) => {
              if (!rangesToHighlight.some(r => r.toString() === range.toString())) {
                  rangesToHighlight.push(range);
              }
          });
      }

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
    if (!highlightMode || dragged.current) return;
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
    tempDiv.innerHTML = formattedSummary;

    const marks = tempDiv.querySelectorAll('mark');
    marks.forEach(mark => {
        if(mark.parentNode) {
            mark.replaceWith(...mark.childNodes);
        }
    });
    
    // Normalizza i nodi di testo per unire quelli adiacenti
    tempDiv.normalize();

    onUpdateSummary(tempDiv.innerHTML);
  }, [onUpdateSummary, formattedSummary]);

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
              {highlightMode ? <SaveIcon className="w-5 h-5" /> : <HighlightIcon className="w-5 h-5" />}
            </button>
            <AudioPlayer key={summary} text={summary} audioUrl={audioUrl} allowAudio={allowAudio} />
          </div>
        </div>
        


        
        {highlightMode && (
          <div className="p-3 bg-yellow-50 border border-yellow-200 rounded-lg text-yellow-800 mb-4 animate-fade-in-fast flex flex-col sm:flex-row items-center justify-between gap-3">
            <div className="text-sm text-center sm:text-left">
                <p className="font-semibold">Modalità evidenziatore attiva.</p>
                <p>Trascina lungo una riga per evidenziare, in verticale per scorrere. Tocca un segno per rimuoverlo.</p>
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
            onPointerCancel={resetStroke}
            onLostPointerCapture={e => { if (e.target === e.currentTarget) resetStroke(); }}
            onClick={handleContentClick}
            className={`prose prose-slate max-w-none text-slate-600 leading-relaxed ${highlightMode ? 'select-none touch-pan-y cursor-crosshair' : ''}`}
            dangerouslySetInnerHTML={{ __html: formattedSummary }}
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
                        <span className="text-slate-600">{boldParts(point).map((part, i) =>
                            i % 2 === 0 ? part : <strong key={i}>{part}</strong>
                        )}</span>
                    </li>
                ))}
            </ul>
        </div>
      )}

    </div>
  );
};
