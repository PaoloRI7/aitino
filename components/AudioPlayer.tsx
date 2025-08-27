import React, { useState, useRef, useCallback } from 'react';
import { PlayIcon, PauseIcon } from './IconComponents';
import { voiceService } from '../services/voiceService';

interface AudioPlayerProps {
  text: string;
}

export const AudioPlayer: React.FC<AudioPlayerProps> = ({ text }) => {
  const [isPlaying, setIsPlaying] = useState(false);
  const [isLoading, setIsLoading] = useState(false);
  const [usingBrowserSynthesis, setUsingBrowserSynthesis] = useState(false);
  const audioRef = useRef<HTMLAudioElement | null>(null);
  const utteranceRef = useRef<SpeechSynthesisUtterance | null>(null);
  
  // Controlla se l'audio è già in cache
  const isAudioReady = voiceService.isAudioCached(text);

  const cleanUp = useCallback(() => {
    if (audioRef.current) {
      audioRef.current.pause();
      audioRef.current.currentTime = 0;
    }
    if (usingBrowserSynthesis && utteranceRef.current) {
      speechSynthesis.cancel();
      utteranceRef.current = null;
    }
    setIsPlaying(false);
    setUsingBrowserSynthesis(false);
  }, [usingBrowserSynthesis]);


  const handlePlayPause = async () => {
    if (isLoading) return;

    // Se sta già riproducendo, ferma la riproduzione
    if (isPlaying) {
      if (usingBrowserSynthesis) {
        // Ferma il sintetizzatore del browser
        speechSynthesis.cancel();
        utteranceRef.current = null;
      } else if (audioRef.current) {
        // Ferma l'audio dell'API esterna
        audioRef.current.pause();
      }
      setIsPlaying(false);
      setUsingBrowserSynthesis(false);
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

      // Se l'API esterna non è disponibile, usa direttamente il browser
      if (!voiceService.isApiAvailable()) {
        console.log('[AudioPlayer] API non disponibile, utilizzo diretto del browser');
        await playWithBrowserSynthesis(cleanText);
        return;
      }

      // Controlla se l'audio è già in cache e di che tipo
      const cachedAudioUrl = voiceService.isAudioCached(cleanText) 
        ? await voiceService.generateAudioUrl(cleanText)
        : null;

      // Se l'audio è in cache e proviene dal browser, usa direttamente speechSynthesis
      if (cachedAudioUrl && cachedAudioUrl.startsWith('browser-speech:')) {
        console.log('[AudioPlayer] Utilizzo sintetizzatore del browser (cached)');
        await playWithBrowserSynthesis(cleanText);
        return;
      }

      // Altrimenti, prova a generare nuovo audio
      const audioUrl = await voiceService.generateAudioUrl(cleanText);
      
      // Se l'API vocale non è disponibile, termina
      if (!audioUrl) {
        console.log('API vocale non disponibile, riproduzione saltata');
        return;
      }

      // Se il risultato è dal browser, usa speechSynthesis
      if (audioUrl.startsWith('browser-speech:')) {
        console.log('[AudioPlayer] Utilizzo sintetizzatore del browser');
        await playWithBrowserSynthesis(cleanText);
        return;
      }
      
      // Altrimenti usa l'audio dell'API esterna
      console.log('[AudioPlayer] Utilizzo audio API esterna');
      await playWithExternalAPI(audioUrl);
      
    } catch (error) {
      console.error('Errore durante la generazione audio:', error);
      setIsPlaying(false);
      setUsingBrowserSynthesis(false);
    } finally {
      setIsLoading(false);
    }
  };

  const playWithBrowserSynthesis = async (cleanText: string) => {
    return new Promise<void>((resolve, reject) => {
      if (!('speechSynthesis' in window)) {
        reject(new Error('Speech synthesis not supported'));
        return;
      }

      // Ferma eventuali sintesi in corso
      speechSynthesis.cancel();

      const utterance = new SpeechSynthesisUtterance(cleanText);
      utterance.lang = 'it-IT';
      utterance.rate = 0.9;
      utterance.pitch = 1;
      utterance.volume = 1;

      utterance.onstart = () => {
        setIsPlaying(true);
        setUsingBrowserSynthesis(true);
      };

      utterance.onend = () => {
        setIsPlaying(false);
        setUsingBrowserSynthesis(false);
        utteranceRef.current = null;
        resolve();
      };

      utterance.onerror = (event) => {
        console.error('Errore sintesi vocale browser:', event.error);
        setIsPlaying(false);
        setUsingBrowserSynthesis(false);
        utteranceRef.current = null;
        reject(new Error(`Speech synthesis error: ${event.error}`));
      };

      utteranceRef.current = utterance;
      speechSynthesis.speak(utterance);
    });
  };

  const playWithExternalAPI = async (audioUrl: string) => {
    const audio = new Audio(audioUrl);
    audioRef.current = audio;
    
    audio.onended = () => {
      setIsPlaying(false);
      URL.revokeObjectURL(audioUrl);
    };
    
    audio.onerror = () => {
      console.error('Errore durante la riproduzione audio API esterna');
      setIsPlaying(false);
      URL.revokeObjectURL(audioUrl);
    };
    
    await audio.play();
    setIsPlaying(true);
  };

  return (
    <div className="flex items-center gap-2">
      <button
        onClick={handlePlayPause}
        disabled={isLoading || !text.trim()}
        className={`p-2 rounded-full transition-colors ${
          isLoading || !text.trim()
            ? 'bg-slate-50 text-slate-300 cursor-not-allowed'
            : usingBrowserSynthesis
            ? 'bg-blue-100 text-blue-600 hover:bg-blue-200 hover:text-blue-700'
            : isAudioReady
            ? 'bg-green-100 text-green-600 hover:bg-green-200 hover:text-green-700'
            : 'bg-slate-100 text-slate-600 hover:bg-slate-200 hover:text-green-600'
        }`}
        aria-label={
          isLoading 
            ? 'Caricamento...' 
            : isPlaying 
            ? (usingBrowserSynthesis ? 'Pausa (Browser)' : 'Pausa') 
            : isAudioReady 
            ? 'Riproduci (pronto)' 
            : 'Riproduci'
        }
        title={
          usingBrowserSynthesis
            ? 'Riproduzione con sintetizzatore del browser'
            : isAudioReady 
            ? 'Audio già pronto per la riproduzione' 
            : 'Genera e riproduci audio'
        }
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