import React, { useRef, useState } from 'react';
import type { Point, ProcessedPage } from '../types';
import { PageCamera } from './PageCamera';
import { PlusCircleIcon, Trash2Icon } from './IconComponents';

interface PageGalleryProps {
  pages: ProcessedPage[];
  maxPages: number;
  onFileSelect: (file: File, outline?: Point[]) => void;
  onRemovePage: (id: string) => void;
  disabled: boolean;
  isProcessing: boolean;
}

export const PageGallery: React.FC<PageGalleryProps> = ({ pages, maxPages, onFileSelect, onRemovePage, disabled, isProcessing }) => {
  const fileInputRef = useRef<HTMLInputElement>(null);
  const [camera, setCamera] = useState(false);

  const handleAddClick = () => {
    if (pages.length >= maxPages) return;
    fileInputRef.current?.click();
  };

  const handleFileChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    if (e.target.files && e.target.files[0] && pages.length < maxPages) {
      onFileSelect(e.target.files[0]);
      e.target.value = ''; 
    }
  };

  const isAtLimit = pages.length >= maxPages;

  return (
    <div className="grid grid-cols-2 sm:grid-cols-3 md:grid-cols-4 lg:grid-cols-5 gap-4">
      {pages.map(page => (
        <div key={page.id} className="relative group aspect-[3/4]">
          <img
            src={page.processedUrl}
            alt="Pagina scansionata"
            className="w-full h-full object-cover rounded-lg shadow-md" 
          />
          <div className="absolute inset-0 bg-black/60 opacity-0 group-hover:opacity-100 transition-opacity flex items-center justify-center rounded-lg">
            <button
              onClick={() => onRemovePage(page.id)}
              disabled={disabled}
              className="p-2 bg-white/80 rounded-full text-red-500 hover:bg-white disabled:opacity-50"
              aria-label="Rimuovi pagina"
            >
              <Trash2Icon className="w-5 h-5" />
            </button>
          </div>
        </div>
      ))}

      {!isAtLimit && (
        <div className="aspect-[3/4] flex flex-col gap-2">
          <input
            type="file"
            ref={fileInputRef}
            className="hidden"
            accept="image/png, image/jpeg"
            onChange={handleFileChange}
            disabled={disabled || isProcessing}
          />
          <button
            onClick={() => setCamera(true)}
            disabled={disabled || isProcessing}
            className="w-full h-full border-2 border-dashed border-slate-300 rounded-lg flex flex-col items-center justify-center text-slate-500 hover:border-green-500 hover:text-green-600 transition-colors disabled:opacity-50 disabled:cursor-not-allowed"
            aria-label="Aggiungi pagina"
          >
            {isProcessing ? (
              <div className="flex flex-col items-center gap-2">
                  <svg className="animate-spin h-8 w-8 text-green-500" xmlns="http://www.w3.org/2000/svg" fill="none" viewBox="0 0 24 24">
                    <circle className="opacity-25" cx="12" cy="12" r="10" stroke="currentColor" strokeWidth="4"></circle>
                    <path className="opacity-75" fill="currentColor" d="M4 12a8 8 0 018-8V0C5.373 0 0 5.373 0 12h4zm2 5.291A7.962 7.962 0 014 12H0c0 3.042 1.135 5.824 3 7.938l3-2.647z"></path>
                  </svg>
                  <span className="text-sm font-medium">Processo...</span>
              </div>
            ) : (
              <>
                <PlusCircleIcon className="w-8 h-8 mb-1" />
                <span className="font-medium text-center text-sm">Scansiona pagina</span>
              </>
            )}
          </button>
          <button className="text-sm font-bold text-teal-800 py-2 underline" disabled={disabled || isProcessing} onClick={handleAddClick}>Carica una foto</button>
          {camera && <PageCamera onClose={() => setCamera(false)} onImport={() => { setCamera(false); handleAddClick(); }}
            onCapture={(file,outline) => { setCamera(false); onFileSelect(file,outline); }} />}
        </div>
      )}
      
      {isAtLimit && (
        <div className="aspect-[3/4] flex items-center justify-center">
          <div className="text-center text-slate-500">
            <div className="text-2xl mb-2">📚</div>
            <span className="text-sm font-medium">Limite raggiunto</span>
            <div className="text-xs text-slate-400 mt-1">Max {maxPages} pagine</div>
          </div>
        </div>
      )}
    </div>
  );
};
