import React, { useState, useRef, useCallback } from 'react';
import { PlayIcon, PauseIcon } from './IconComponents';
import { voiceService } from '../services/voiceService';

interface AudioPlayerProps {
  text: string;
}

export const AudioPlayer: React.FC<AudioPlayerProps> = ({ text }) => {
  const [isPlaying, setIsPlaying] = useState(false);
  const [isLoading, setIsLoading] = useState(false);
  const audioRef = useRef<HTMLAudioElement | null>(null);
  
  // Controlla se l'audio è già in cache
  const isAudioReady = voiceService.isAudioCached(text);

  const cleanUp = useCallback(() => {
    if (audioRef.current) {
      audioRef.current.pause();
      audioRef.current.currentTime = 0;
    }
    setIsPlaying(false);
  }, []);


  const handlePlayPause = async () => {
    if (isLoading) return;

    if (isPlaying && audioRef.current) {
      audioRef.current.pause();
      setIsPlaying(false);
      return;
    }

    try {
      setIsLoading(true);
      
      // Rimuovi gli asterischi dal testo per la sintesi vocale
      const cleanText = text.replace(/\*\*/g, '').replace(/\*/g, '');
      
      if (!cleanText.trim()) {
        console.warn('Nessun testo da riprodurre');
        return;
      }

      // Genera l'audio tramite il nuovo servizio
      const audioUrl = await voiceService.generateAudioUrl(cleanText);
      
      // Se l'API vocale non è disponibile, mostra un messaggio e termina
      if (!audioUrl) {
        console.log('API vocale non disponibile, riproduzione saltata');
        return;
      }
      
      // Crea un nuovo elemento audio
      const audio = new Audio(audioUrl);
      audioRef.current = audio;
      
      audio.onended = () => {
        setIsPlaying(false);
        URL.revokeObjectURL(audioUrl); // Pulisci l'URL oggetto
      };
      
      audio.onerror = () => {
        console.error('Errore durante la riproduzione audio');
        setIsPlaying(false);
        URL.revokeObjectURL(audioUrl);
      };
      
      await audio.play();
      setIsPlaying(true);
      
    } catch (error) {
      console.error('Errore durante la generazione audio:', error);
      setIsPlaying(false);
    } finally {
      setIsLoading(false);
    }
  };

  return (
    <div className="flex items-center gap-2">
      <button
        onClick={handlePlayPause}
        disabled={isLoading || !text.trim()}
        className={`p-2 rounded-full transition-colors ${
          isLoading || !text.trim()
            ? 'bg-slate-50 text-slate-300 cursor-not-allowed'
            : isAudioReady
            ? 'bg-green-100 text-green-600 hover:bg-green-200 hover:text-green-700'
            : 'bg-slate-100 text-slate-600 hover:bg-slate-200 hover:text-green-600'
        }`}
        aria-label={isLoading ? 'Caricamento...' : isPlaying ? 'Pausa' : isAudioReady ? 'Riproduci (pronto)' : 'Riproduci'}
        title={isAudioReady ? 'Audio già pronto per la riproduzione' : 'Genera e riproduci audio'}
      >
        {isLoading ? (
          <div className="w-5 h-5 border-2 border-slate-300 border-t-slate-600 rounded-full animate-spin" />
        ) : isPlaying ? (
          <PauseIcon className="w-5 h-5" />
        ) : (
          <PlayIcon className="w-5 h-5" />
        )}
      </button>
    </div>
  );
};