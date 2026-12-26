import React, { useState, useRef, useEffect } from 'react';
import { PlayIcon, PauseIcon } from './IconComponents';
import { voiceService } from '../services/voiceService';

interface AudioPlayerProps {
  allowAudio: boolean;
  text: string;
  audioUrl?: string; // URL dell'audio salvato (opzionale)
}

export const AudioPlayer: React.FC<AudioPlayerProps> = ({ text, audioUrl, allowAudio }) => {
  const [isPlaying, setIsPlaying] = useState(false);
  const [isLoading, setIsLoading] = useState(false);
  const [isGeneratingAudio, setIsGeneratingAudio] = useState(false); // Nuovo stato per tracciare la generazione audio
  const [usingBrowserSynthesis, setUsingBrowserSynthesis] = useState(false);
  const [isPaused, setIsPaused] = useState(false); // Nuovo stato per tracciare se l'audio è in pausa
  const [currentTime, setCurrentTime] = useState(0); // Posizione corrente dell'audio
  const audioRef = useRef<HTMLAudioElement | null>(null);
  const mounted = useRef(false);
  const utteranceRef = useRef<SpeechSynthesisUtterance | null>(null);
  const browserTextRef = useRef<string>(''); // Testo per la sintesi browser
  const browserWordsRef = useRef<string[]>([]); // Parole per la sintesi browser
  const browserCurrentWordRef = useRef<number>(0); // Parola corrente per la sintesi browser
  
  // Controlla se l'audio è già in cache o se abbiamo un URL salvato
  const isAudioReady = audioUrl || voiceService.isAudioCached(text);
  
  // Controlla se l'audio è in fase di pre-generazione
  const isPreGenerating = voiceService.isAudioGenerating(text);
  
  // Effetto per registrare il callback quando l'audio è pronto
  useEffect(() => {
    // Se l'audio non è già disponibile e non abbiamo un URL salvato, registra il callback
    if (!audioUrl && !voiceService.isAudioCached(text)) {
      const handleAudioReady = (generatedAudioUrl: string | null) => {
        console.log('[AudioPlayer] Audio pronto tramite callback:', !!generatedAudioUrl);
        // Resetta immediatamente gli stati di loading quando l'audio è pronto
        setIsLoading(false);
        setIsGeneratingAudio(false);
      };
      
      return voiceService.onAudioReady(text, handleAudioReady);
    }
  }, [text, audioUrl]);

  useEffect(() => {
    mounted.current = true;
    return () => {
      mounted.current = false;
      audioRef.current?.pause();
      if (typeof window.speechSynthesis !== 'undefined') voiceService.stopBrowserSynthesis();
    };
  }, []);


  const handlePlayPause = async () => {
    // Previeni chiamate multiple se è già in corso una generazione audio o pre-generazione
    if (isLoading || isGeneratingAudio || isPreGenerating) return;

    // Se sta già riproducendo, metti in pausa
    if (isPlaying) {
      if (usingBrowserSynthesis) {
        // Pausa il sintetizzatore del browser
        voiceService.stopBrowserSynthesis();
        utteranceRef.current = null;
      } else if (audioRef.current) {
        // Pausa l'audio dell'API esterna e salva la posizione
        audioRef.current.pause();
        setCurrentTime(audioRef.current.currentTime);
      }
      setIsPlaying(false);
      setIsPaused(true);
      return;
    }

    // Se è in pausa, riprendi la riproduzione
    if (isPaused) {
      if (usingBrowserSynthesis) {
        // Riprendi la sintesi browser dalla parola corrente
        await resumeBrowserSynthesis();
      } else if (audioRef.current) {
        // Riprendi l'audio dell'API esterna dalla posizione salvata
        audioRef.current.currentTime = currentTime;
        await audioRef.current.play();
        setIsPlaying(true);
        setIsPaused(false);
      }
      return;
    }

    try {
      // Rimuovi gli asterischi dal testo per la sintesi vocale
      const cleanText = text.replace(/\*\*/g, '').replace(/\*/g, '');
      
      if (!cleanText.trim()) {
        console.warn('Nessun testo da riprodurre');
        return;
      }

      // Se abbiamo un audioUrl salvato, usalo direttamente
      if (audioUrl) {
        console.log('[AudioPlayer] Utilizzo audio salvato dalla sessione');
        setIsLoading(true);
        setIsGeneratingAudio(false);
        await playWithExternalAPI(audioUrl, true); // true indica che è da sessione salvata
        return;
      }

      // Se l'API esterna non è disponibile, usa direttamente il browser
      if (!voiceService.isApiAvailable()) {
        console.log('[AudioPlayer] API non disponibile, utilizzo diretto del browser');
        setIsLoading(true);
        await playWithBrowserSynthesis(cleanText);
        return;
      }

      // Controlla se l'audio è già in cache
      if (voiceService.isAudioCached(cleanText)) {
        setIsLoading(true);
        const cachedAudioUrl = await voiceService.generateAudioUrl(cleanText);
        
        // Tutti gli audio sono ora blob validi, non serve controllo speciale
        
        // Se l'audio in cache è dall'API esterna, usalo
        if (cachedAudioUrl) {
          console.log('[AudioPlayer] Utilizzo audio API esterna (cached)');
          setIsGeneratingAudio(false);
          await playWithExternalAPI(cachedAudioUrl);
          return;
        }
      }

      // Se l'audio non è in cache, inizia la generazione
      setIsGeneratingAudio(true);
      setIsLoading(true);
      console.log('[AudioPlayer] Inizio generazione nuovo audio...');
      
      // Prova a generare nuovo audio solo se l'API è disponibile
      const generatedAudioUrl = await voiceService.generateAudioUrl(cleanText);
      
      // Se l'API vocale non è disponibile, usa il browser
      if (!generatedAudioUrl) {
        console.log('[AudioPlayer] API non disponibile durante generazione, uso browser');
        await playWithBrowserSynthesis(cleanText);
        return;
      }

      // Tutti gli audio sono ora blob validi, usa l'elemento audio normale
      
      // Altrimenti usa l'audio dell'API esterna
      console.log('[AudioPlayer] Utilizzo audio API esterna');
      await playWithExternalAPI(generatedAudioUrl);
      
    } catch (error) {
      console.error('Errore durante la generazione audio:', error);
      setIsPlaying(false);
      setUsingBrowserSynthesis(false);
      setIsLoading(false);
      setIsGeneratingAudio(false);
    }
  };

  const playWithBrowserSynthesis = async (cleanText: string) => {
    if (!mounted.current) return;
    try {
      setUsingBrowserSynthesis(true);
      setIsPlaying(true);
      setIsPaused(false);
      setIsLoading(false); // Rimuovi il loading quando inizia la riproduzione
      
      // Salva il testo e dividi in parole per la gestione della pausa/ripresa
      browserTextRef.current = cleanText;
      browserWordsRef.current = cleanText.split(' ');
      browserCurrentWordRef.current = 0;
      
      // Usa il metodo del voiceService per la riproduzione manuale
      await voiceService.playTextWithBrowser(cleanText);
      
      // La riproduzione è terminata
      setIsPlaying(false);
      setIsPaused(false);
      setUsingBrowserSynthesis(false);
      utteranceRef.current = null;
      browserCurrentWordRef.current = 0;
      
    } catch (error) {
      console.error('Errore nella sintesi vocale del browser:', error);
      setIsPlaying(false);
      setIsPaused(false);
      setUsingBrowserSynthesis(false);
      utteranceRef.current = null;
      browserCurrentWordRef.current = 0;
      throw error;
    }
  };

  const resumeBrowserSynthesis = async () => {
    try {
      if (browserWordsRef.current.length === 0) {
        // Se non ci sono parole salvate, riprendi dall'inizio
        await playWithBrowserSynthesis(browserTextRef.current);
        return;
      }
      
      // Riprendi dalla parola corrente
      const remainingText = browserWordsRef.current.slice(browserCurrentWordRef.current).join(' ');
      
      if (remainingText.trim()) {
        setUsingBrowserSynthesis(true);
        setIsPlaying(true);
        setIsPaused(false);
        
        await voiceService.playTextWithBrowser(remainingText);
        
        // La riproduzione è terminata
        setIsPlaying(false);
        setIsPaused(false);
        setUsingBrowserSynthesis(false);
        utteranceRef.current = null;
        browserCurrentWordRef.current = 0;
      }
    } catch (error) {
      console.error('Errore nella ripresa sintesi vocale del browser:', error);
      setIsPlaying(false);
      setIsPaused(false);
      setUsingBrowserSynthesis(false);
      utteranceRef.current = null;
      browserCurrentWordRef.current = 0;
      throw error;
    }
  };

  const playWithExternalAPI = async (audioUrl: string, isFromSavedSession: boolean = false) => {
    if (!mounted.current) return;
    const audio = new Audio(audioUrl);
    audioRef.current = audio;
    
    audio.onended = () => {
      setIsPlaying(false);
      setIsPaused(false);
      setCurrentTime(0);
      URL.revokeObjectURL(audioUrl);
    };
    
    audio.onerror = async () => {
      console.error('Errore durante la riproduzione audio API esterna');
      setIsPlaying(false);
      setIsPaused(false);
      setCurrentTime(0);
      URL.revokeObjectURL(audioUrl);
      
      // Se l'errore è su un audio salvato da sessione (probabilmente cancellato da Supabase),
      // prova a rigenerare l'audio
      if (isFromSavedSession && allowAudio) {
        console.log('[AudioPlayer] Audio salvato non disponibile, tentativo di rigenerazione...');
        try {
          const cleanText = text.replace(/\*\*/g, '').replace(/\*/g, '');
          
          // Prova prima a rigenerare con l'API esterna
          if (voiceService.isApiAvailable()) {
            setIsGeneratingAudio(true);
            setIsLoading(true);
            const newAudioUrl = await voiceService.generateAudioUrl(cleanText);
            if (newAudioUrl) {
              console.log('[AudioPlayer] Audio rigenerato con successo');
              await playWithExternalAPI(newAudioUrl, false); // Non è più da sessione salvata
              return;
            }
          }
          
          // Se l'API non è disponibile, usa la sintesi del browser
          console.log('[AudioPlayer] Fallback a sintesi browser per audio rigenerato');
          await playWithBrowserSynthesis(cleanText);
        } catch (regenerationError) {
          console.error('[AudioPlayer] Errore nella rigenerazione audio:', regenerationError);
          // Reset degli stati in caso di errore
          setIsLoading(false);
          setIsGeneratingAudio(false);
        }
      }
    };
    
    // Aggiungi listener per aggiornare la posizione corrente
    audio.ontimeupdate = () => {
      setCurrentTime(audio.currentTime);
    };
    
    // Listener per quando l'audio inizia effettivamente a riprodursi
    audio.onplay = () => {
      setIsLoading(false);
      setIsGeneratingAudio(false);
      setIsPlaying(true);
      setIsPaused(false);
    };
    
    await audio.play();
  };

  if (!allowAudio && !audioUrl) return <span className="text-xs text-slate-500">Generazione audio non abilitata</span>;
  return (
    <div className="flex items-center gap-2">
      <button
        onClick={handlePlayPause}
        disabled={(isLoading || isGeneratingAudio || isPreGenerating) || !text.trim()}
        className={`p-2 rounded-full transition-colors ${
          (isLoading || isGeneratingAudio || isPreGenerating) || !text.trim()
            ? 'bg-slate-50 text-slate-300 cursor-not-allowed'
            : usingBrowserSynthesis
            ? 'bg-blue-100 text-blue-600 hover:bg-blue-200 hover:text-blue-700'
            : isAudioReady
            ? 'bg-green-100 text-green-600 hover:bg-green-200 hover:text-green-700'
            : 'bg-slate-100 text-slate-600 hover:bg-slate-200 hover:text-green-600'
        }`}
        aria-label={
          isPreGenerating
          ? 'Sto creando l\'audio...'
          : isGeneratingAudio
          ? 'Generazione audio in corso...'
          : isLoading 
            ? 'Caricamento...' 
            : isPlaying 
            ? (usingBrowserSynthesis ? 'Pausa (Browser)' : 'Pausa') 
            : isPaused
            ? 'Riprendi'
            : isAudioReady 
            ? 'Riproduci (pronto)' 
            : 'Riproduci'
        }
        title={
          isPreGenerating
          ? 'Sto creando l\'audio, attendere...'
          : isGeneratingAudio
          ? 'Generazione audio in corso, attendere...'
          : isLoading
            ? 'Caricamento...'
            : isPaused
            ? 'Riprendi la riproduzione da dove si era fermata'
            : usingBrowserSynthesis
            ? 'Riproduzione con sintetizzatore del browser'
            : isAudioReady 
            ? 'Audio già pronto per la riproduzione' 
            : 'Genera e riproduci audio'
        }
      >
        {isPreGenerating ? (
          <div className="w-5 h-5 border-2 border-slate-300 border-t-slate-600 rounded-full animate-spin" />
        ) : (isLoading || isGeneratingAudio) ? (
          <div className="w-5 h-5 border-2 border-slate-300 border-t-slate-600 rounded-full animate-spin" />
        ) : isPlaying ? (
          <PauseIcon className="w-5 h-5" />
        ) : (
          <PlayIcon className="w-5 h-5" />
        )}
      </button>
      <div className="text-xs text-slate-500 mt-1">
        {isPreGenerating
        ? 'Sto creando l\'audio...'
        : isGeneratingAudio
        ? 'Generazione audio in corso...'
        : isLoading
          ? 'Caricamento...'
          : isPlaying
          ? usingBrowserSynthesis
            ? 'In riproduzione (Browser)'
            : 'In riproduzione'
          : isPaused
          ? 'In pausa'
          : isAudioReady
          ? 'Audio pronto'
          : 'Pronto per la riproduzione'
        }
      </div>
    </div>
  );
};
