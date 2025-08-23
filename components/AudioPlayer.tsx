import React, { useState, useEffect, useRef, useCallback } from 'react';
import { PlayIcon, PauseIcon } from './IconComponents';

interface AudioPlayerProps {
  text: string;
}

export const AudioPlayer: React.FC<AudioPlayerProps> = ({ text }) => {
  const [isPlaying, setIsPlaying] = useState(false);
  const [voices, setVoices] = useState<SpeechSynthesisVoice[]>([]);
  const utteranceRef = useRef<SpeechSynthesisUtterance | null>(null);

  useEffect(() => {
    const loadVoices = () => {
      setVoices(window.speechSynthesis.getVoices());
    };

    if (typeof window.speechSynthesis === 'undefined') {
      console.warn('Speech Synthesis non supportato in questo browser.');
      return;
    }

    window.speechSynthesis.onvoiceschanged = loadVoices;
    loadVoices();

    return () => {
      window.speechSynthesis.onvoiceschanged = null;
    };
  }, []);

  const cleanUp = useCallback(() => {
    if (window.speechSynthesis) {
      window.speechSynthesis.cancel();
    }
    setIsPlaying(false);
  }, []);

  useEffect(() => {
    if (!('speechSynthesis' in window) || !text) {
      return;
    }
    
    // Rimuovi gli asterischi dal testo per la sintesi vocale
    const cleanText = text.replace(/\*\*/g, '').replace(/\*/g, '');
    const utterance = new SpeechSynthesisUtterance(cleanText);
    utterance.lang = 'it-IT';
    
    const italianVoice = voices.find(voice => voice.lang === 'it-IT' && voice.localService);
    if (italianVoice) {
      utterance.voice = italianVoice;
    } else {
      const anyItalianVoice = voices.find(voice => voice.lang === 'it-IT');
      if (anyItalianVoice) {
        utterance.voice = anyItalianVoice;
      }
    }

    utterance.onend = () => setIsPlaying(false);
    utteranceRef.current = utterance;

    return () => {
      cleanUp();
    };
  }, [text, voices, cleanUp]);


  const handlePlayPause = () => {
    if (!window.speechSynthesis || !utteranceRef.current) return;

    if (isPlaying) {
      window.speechSynthesis.pause();
      setIsPlaying(false);
    } else {
       if (window.speechSynthesis.paused) {
         window.speechSynthesis.resume();
       } else {
         window.speechSynthesis.speak(utteranceRef.current);
       }
       setIsPlaying(true);
    }
  };

  if (!('speechSynthesis' in window)) {
      return null;
  }

  return (
    <div className="flex items-center gap-2">
      <button
        onClick={handlePlayPause}
        className="p-2 rounded-full bg-slate-100 text-slate-600 hover:bg-slate-200 hover:text-green-600 transition-colors"
        aria-label={isPlaying ? 'Pausa' : 'Riproduci'}
      >
        {isPlaying ? <PauseIcon className="w-5 h-5" /> : <PlayIcon className="w-5 h-5" />}
      </button>
    </div>
  );
};