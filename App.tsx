import React, { useState, useCallback, useEffect, useRef } from 'react';

// Utility function to convert **text** to <strong>text</strong>
const convertMarkdownBold = (text: string | undefined | null): string => {
  if (!text) return '';
  return text.replace(/\*\*(.*?)\*\*/g, '<strong>$1</strong>');
};
import { Header } from './components/Header';
import { PageGallery } from './components/PageGallery';
import { StudyAids } from './components/StudyAids';
import { Loader } from './components/Loader';
import { MiniGame } from './components/MiniGame';
import { processImageWithCorners } from './services/imageProcessor';
import { generateStudyAids, startChatSession, continueChatStream, endChatSession } from './services/geminiService';
import type { ChatMessage, StudyContent, ProcessedPage, Point, StudySession } from './types';
import { MistralIcon, PlusCircleIcon, SaveIcon } from './components/IconComponents';
import { CornerSelector } from './components/CornerSelector';
import { AnimatedBackground } from './components/AnimatedBackground';
import { resizeImage } from './services/imageResizer';
import { LibraryView } from './components/LibraryView';
import { saveSession as saveSessionToStorage, getSessions, uploadPageImage, getSessionById } from './services/storageService';
import { UserMenu } from './components/UserMenu';
import { CreditsView } from './components/CreditsView';
import { BottomNavBar, ActiveTab } from './components/BottomNavBar';
import { ConfirmationModal } from './components/ConfirmationModal';
import { PromptModal } from './components/PromptModal';
import { AuthRequiredModal } from './components/AuthRequiredModal';
import { useAuth } from './components/AuthContext';
import { AuthView } from './components/AuthView';
import { translateSupabaseError } from './utils/errorTranslations';
import { useUserStars } from './services/starsService';
import { voiceService } from './services/voiceService';
import { 
  saveCurrentSession, 
  loadCurrentSession, 
  clearCurrentSession, 
  hasCurrentSession, 
  setupPageRefreshWarning 
} from './services/sessionPersistence';
import { analytics } from './services/analytics';
import { logoAitino, dinoAitino } from './assets/images';


type MainView = 'splash' | 'upload' | 'studying' | 'library' | 'credits';

interface ImageToCrop {
    url: string;
    bitmap: ImageBitmap;
}

const MAX_FILE_SIZE_MB = 20;
const MAX_FILE_SIZE_BYTES = MAX_FILE_SIZE_MB * 1024 * 1024;

export default function App() {
  const { user, signOut, error, loading } = useAuth();
  const { stars, loading: starsLoading, refreshStars } = useUserStars();
  const [mainView, setMainView] = useState<MainView>('upload'); // 'splash' disabilitata temporaneamente
  const [previousMainView, setPreviousMainView] = useState<MainView>('upload');
  const [activeTab, setActiveTab] = useState<ActiveTab>('summary');
  
  const [isProcessing, setIsProcessing] = useState<boolean>(false);
  const [isLoading, setIsLoading] = useState<boolean>(false); // For general loading
  const [isAIProcessing, setIsAIProcessing] = useState<boolean>(false); // For AI image processing
  const [isProcessingComplete, setIsProcessingComplete] = useState<boolean>(false);
  const [localError, setLocalError] = useState<string | null>(null);
  const [retryAction, setRetryAction] = useState<(() => void) | null>(null);
  const [countdown, setCountdown] = useState(0);
  
  const [processedPages, setProcessedPages] = useState<ProcessedPage[]>([]);
  const [studyContent, setStudyContent] = useState<StudyContent | null>(null);
  const [currentSessionId, setCurrentSessionId] = useState<string | null>(null);
  const [sessionTitle, setSessionTitle] = useState<string>('');

  const [chatHistory, setChatHistory] = useState<ChatMessage[]>([]);
  const [isAnswering, setIsAnswering] = useState<boolean>(false);
  const [imageToCrop, setImageToCrop] = useState<ImageToCrop | null>(null);
  
  const [isUserMenuOpen, setIsUserMenuOpen] = useState(false);
  const menuRef = useRef<HTMLDivElement>(null);
  
  const [authView, setAuthView] = useState<'login' | 'register' | null>(null);
  const [logoutFeedback, setLogoutFeedback] = useState(false);
  const [sessionRecovered, setSessionRecovered] = useState(false);
  const [showRecoveryMessage, setShowRecoveryMessage] = useState(false);
  const [showAudioWaitMessage, setShowAudioWaitMessage] = useState(false);
  
  // Stati per il bottone di salvataggio
  const [isAudioReady, setIsAudioReady] = useState(false);
  const [isAudioGenerating, setIsAudioGenerating] = useState(false);

  const [confirmation, setConfirmation] = useState<{
    title: string;
    message: React.ReactNode;
    confirmText: string;
    cancelText?: string;
    onConfirm: () => void;
    onCancel: () => void;
    confirmButtonClass?: string;
  } | null>(null);

  const [prompt, setPrompt] = useState<{
    title: string;
    message: React.ReactNode;
    confirmText?: string;
    onConfirm: (value: string) => void;
    onCancel: () => void;
  } | null>(null);

  const [showAuthRequiredModal, setShowAuthRequiredModal] = useState(false);


  useEffect(() => {
    const setAppHeight = () => {
      document.documentElement.style.setProperty('--app-height', `${window.innerHeight}px`);
    };
    window.addEventListener('resize', setAppHeight);
    setAppHeight();
    return () => {
      window.removeEventListener('resize', setAppHeight);
    };
  }, []);

  // Gestione aggiornamenti Service Worker
  useEffect(() => {
    if ('serviceWorker' in navigator) {
      navigator.serviceWorker.register('/sw.js')
        .then((registration) => {
          console.log('Service Worker registrato:', registration);
          
          // Controlla aggiornamenti ogni 30 secondi
          setInterval(() => {
            registration.update();
          }, 30000);
          
          // Gestisce nuovi service worker in attesa
          registration.addEventListener('updatefound', () => {
            const newWorker = registration.installing;
            if (newWorker) {
              newWorker.addEventListener('statechange', () => {
                if (newWorker.state === 'installed' && navigator.serviceWorker.controller) {
                  // Nuovo service worker disponibile, ricarica la pagina
                  if (confirm('È disponibile una nuova versione dell\'app. Vuoi ricaricare per ottenerla?')) {
                    window.location.reload();
                  }
                }
              });
            }
          });
        })
        .catch((error) => {
          console.error('Errore registrazione Service Worker:', error);
        });
    }
  }, []);

  // Recupero automatico della sessione al caricamento
  useEffect(() => {
    const savedSession = loadCurrentSession();
    if (savedSession && !sessionRecovered) {
      setProcessedPages(savedSession.processedPages);
      setStudyContent(savedSession.studyContent);
      setSessionTitle(savedSession.studyContent?.title || '');
      setChatHistory(savedSession.chatHistory);
      setCurrentSessionId(savedSession.currentSessionId);
      setActiveTab(savedSession.activeTab as ActiveTab);
      
      if (savedSession.studyContent) {
        setMainView('studying');
      }
      
      setSessionRecovered(true);
      setShowRecoveryMessage(true);
      
      // Nascondi il messaggio dopo 5 secondi
      setTimeout(() => setShowRecoveryMessage(false), 5000);
    }
  }, [sessionRecovered]);

  // Gestione dei parametri URL per sessioni condivise
  useEffect(() => {
    const urlParams = new URLSearchParams(window.location.search);
    const sharedSessionId = urlParams.get('session');
    
    if (sharedSessionId) {
      const loadSharedSession = async () => {
        try {
          const sharedSession = await getSessionById(sharedSessionId);
          if (sharedSession) {
            handleLoadSession(sharedSession);
            // Rimuovi il parametro dall'URL senza ricaricare la pagina
            window.history.replaceState({}, document.title, window.location.pathname);
          } else {
            setLocalError('Sessione non trovata o non più disponibile.');
          }
        } catch (error) {
          console.error('Errore nel caricare la sessione condivisa:', error);
          setLocalError('Errore nel caricare la sessione condivisa.');
        }
      };
      
      loadSharedSession();
    }
  }, []);

  // Salvataggio automatico della sessione quando cambiano i dati
  useEffect(() => {
    if (sessionRecovered && (processedPages.length > 0 || studyContent || chatHistory.length > 0)) {
      saveCurrentSession({
        processedPages,
        studyContent,
        chatHistory,
        currentSessionId,
        activeTab
      });
    }
  }, [processedPages, studyContent, chatHistory, currentSessionId, activeTab, sessionRecovered]);

  // Setup avviso per aggiornamento pagina
  useEffect(() => {
    const hasUnsavedContent = () => {
      return processedPages.length > 0 || studyContent !== null || chatHistory.length > 0;
    };
    
    const removeWarning = setupPageRefreshWarning(hasUnsavedContent);
    
    return removeWarning;
  }, [processedPages, studyContent, chatHistory]);

  // Gestione stato audio per il bottone di salvataggio
  useEffect(() => {
    if (studyContent) {
      const summaryText = studyContent.summary || '';
      setIsAudioReady(studyContent.audioUrl || voiceService.isAudioCached(summaryText));
      setIsAudioGenerating(voiceService.isAudioGenerating(summaryText));
      
      if (!studyContent.audioUrl && !voiceService.isAudioCached(summaryText)) {
        const handleAudioReady = (audioUrl: string | null) => {
          setIsAudioReady(!!audioUrl);
          setIsAudioGenerating(false);
        };
        
        voiceService.onAudioReady(summaryText, handleAudioReady);
      }
    }
  }, [studyContent]);

  useEffect(() => {
    const handleClickOutside = (event: MouseEvent) => {
        if (menuRef.current && !menuRef.current.contains(event.target as Node)) {
            setIsUserMenuOpen(false);
        }
    };
    document.addEventListener("mousedown", handleClickOutside);
    return () => document.removeEventListener("mousedown", handleClickOutside);
  }, []);
  
  useEffect(() => {
    let timer: ReturnType<typeof setTimeout>;
    // Start countdown only when a retry action is set and there's no active countdown.
    if (retryAction && countdown === 0) {
        setCountdown(3);
    } else if (countdown > 0) {
        timer = setTimeout(() => setCountdown(c => c - 1), 1000);
    }
    return () => clearTimeout(timer);
  }, [retryAction, countdown]);

  const navigateTo = useCallback((view: MainView) => {
    setPreviousMainView(mainView);
    setMainView(view);
    // Scroll to top when changing views
    window.scrollTo({ top: 0, behavior: 'smooth' });
    
    // Track page navigation
    analytics.trackPageView(`AiTino - ${view.charAt(0).toUpperCase() + view.slice(1)}`, window.location.href);
  }, [mainView]);

  const handleTabChange = useCallback((tab: ActiveTab) => {
    setActiveTab(tab);
    
    // Track tab navigation as virtual page view
    const tabNames = {
      'summary': 'Riassunto',
      'flashcards': 'Flashcards', 
      'quiz': 'Quiz',
      'qa': 'Domande e Risposte'
    };
    
    analytics.trackPageView(`AiTino - Studying - ${tabNames[tab]}`, `${window.location.href}#${tab}`);
    
    // Scroll to top when changing tabs with a small delay
    setTimeout(() => {
      window.scrollTo({ top: 0, behavior: 'smooth' });
    }, 100);
  }, []);

  const goBack = useCallback(() => {
    // Prevent going back to splash screen
    if (previousMainView === 'splash') {
      setMainView('upload');
    } else {
      setMainView(previousMainView);
    }
  }, [previousMainView]);

  useEffect(() => {
      // Chiudi solo se login riuscito (utente presente e non in caricamento)
      if (user && authView && !loading) {
          setAuthView(null);
      }
  }, [user, authView, loading]);


  const handleFileSelect = useCallback(async (file: File) => {
    if (imageToCrop) imageToCrop.bitmap.close();
    setImageToCrop(null);
    setIsProcessing(true);
    setLocalError(null);
    setRetryAction(null);

    // Track file upload attempt
    analytics.trackUserInteraction('file_upload_start', 'image_file', 'upload');

    if (file.size > MAX_FILE_SIZE_BYTES) {
        setLocalError(`L'immagine è troppo grande (${(file.size / 1024 / 1024).toFixed(1)}MB). Prova con un'immagine più piccola (max ${MAX_FILE_SIZE_MB}MB) per evitare problemi di stabilità.`);
        analytics.trackError('file_too_large', `File size: ${(file.size / 1024 / 1024).toFixed(1)}MB`, 'upload');
        setIsProcessing(false);
        return;
    }

    try {
        const resizedImage = await resizeImage(file, 1280);
        setImageToCrop(resizedImage);
        analytics.trackUserInteraction('file_upload_success', 'image_file', 'upload');
    } catch (e) {
        const errorMessage = e instanceof Error ? e.message : "Impossibile caricare l'immagine.";
        setLocalError(errorMessage);
        analytics.trackError('file_upload_failed', errorMessage, 'upload');
    } finally {
        setIsProcessing(false);
    }
  }, [imageToCrop]);

  const handleCropCancel = useCallback(() => {
    if (imageToCrop) imageToCrop.bitmap.close();
    setImageToCrop(null);
  }, [imageToCrop]);

  const handleCropConfirm = useCallback(async (points: Point[]) => {
    if (!imageToCrop) return;
    
    setIsProcessing(true);
    setLocalError(null);
    const imageToProcess = imageToCrop;
    setImageToCrop(null);

    try {
        const processedUrl = await processImageWithCorners(imageToProcess.bitmap, points);
        const base64 = processedUrl.split(',')[1];
        if (!base64) throw new Error('Impossibile estrarre base64.');

        const newPage: ProcessedPage = {
            id: `${Date.now()}-${Math.random()}`,
            processedUrl,
            base64,
        };
        
        setProcessedPages(prev => [...prev, newPage]);
        analytics.trackUserInteraction('image_processed', 'page_crop', 'upload');

    } catch (e) {
        console.error(e);
        setLocalError('Impossibile elaborare la pagina. Riprova.');
    } finally {
        imageToProcess.bitmap.close();
        setIsProcessing(false);
    }
  }, [imageToCrop]);

  const handleRemovePage = useCallback((id: string) => {
    setProcessedPages(prev => prev.filter(p => p.id !== id));
  }, []);

  const handleStartStudy = useCallback(async () => {
    if (processedPages.length === 0) return;

    // Track study session start
    analytics.trackStudyAction('study_session_start', undefined, undefined);

    setIsAIProcessing(true);
    setLocalError(null);
    setRetryAction(null);
    setStudyContent(null);
    setChatHistory([]);
    setCurrentSessionId(null);
    setActiveTab('summary');

    try {
      const imagesBase64 = processedPages.map(p => p.base64);
      const { title, fullText, summary, flashcards, quiz, keyPoints } = await generateStudyAids(imagesBase64);

      // Convert markdown bold to HTML for summary
      const summaryHtml = convertMarkdownBold(summary);
      setStudyContent({ title, fullText, summary, summaryHtml, flashcards, quiz, keyPoints });
      setSessionTitle(title || 'Sessione di Studio');

      // Create initial chat history with context for the AI
      const systemPromptText = `Sei AiTino, un tutor IA esperto. 

CONTENUTO DEL MATERIALE:
"${fullText}"

STILE DI RISPOSTA:
- Risposte ULTRA-CONCISE (massimo 80-100 parole)
- Vai SUBITO al punto, zero introduzioni
- Una sola idea principale per risposta
- Usa esempi pratici e semplici
- Concludi sempre con una domanda breve (max 10 parole)

IMPORTANTE: Risposte brevissime e focalizzate. Ogni parola deve essere essenziale.`;
      
      startChatSession(systemPromptText);

      const displaySystemMessage: ChatMessage = { 
        role: 'system', 
        text: `Ciao! Sono AiTino, il tuo tutor personale. Ho analizzato il materiale che hai caricato e sono pronto ad aiutarti con qualsiasi domanda o chiarimento. Chiedi pure tutto quello che vuoi sapere! 📚✨`
      };
      setChatHistory([displaySystemMessage]);
      
      navigateTo('studying');
      analytics.trackStudyAction('study_content_generated', undefined, undefined);
    } catch (e) {
      console.error(e);
      setLocalError('Impossibile generare il materiale di studio. La connessione con i server magici è fallita.');
      setRetryAction(() => () => handleStartStudy());
    } finally {
      setIsProcessingComplete(true);
      // setIsLoading(false) verrà chiamato quando l'utente sceglie di uscire dal gioco
    }
  }, [processedPages, navigateTo]);

  const handleSendMessage = useCallback(async (message: string) => {
    if (isAnswering) return;
    
    // Track chat message
    analytics.trackChatMessage('user');
    
    setIsAnswering(true);
    const newUserMessage: ChatMessage = { role: 'user', text: message };
    setChatHistory(prev => [...prev, newUserMessage]);
    
    try {
        const responseStream = await continueChatStream(message);
        
        let modelResponseText = '';
        setChatHistory(prev => [...prev, { role: 'model', text: '' }]);
        
        for await (const chunk of responseStream) {
            const chunkText = chunk.text;
            if (chunkText) {
                modelResponseText += chunkText;
                setChatHistory(prev => {
                    const newHistory = [...prev];
                    if (newHistory.length > 0 && newHistory[newHistory.length - 1].role === 'model') {
                        newHistory[newHistory.length - 1].text = modelResponseText;
                    }
                    return newHistory;
                });
            }
        }
    } catch (e) {
        const errorText = e instanceof Error ? e.message : 'Si è verificato un errore sconosciuto.';
        setChatHistory(prev => [...prev, { role: 'model', text: `Scusa, ho riscontrato un errore: ${errorText}` }]);
    } finally {
        setIsAnswering(false);
    }
}, [isAnswering]);


  const resetStateAndGoToUpload = () => {
    if (imageToCrop) imageToCrop.bitmap.close();
    endChatSession();
    clearCurrentSession(); // Pulisce il localStorage
    setImageToCrop(null);
    setMainView('upload');
    setPreviousMainView('upload');
    setActiveTab('summary');
    setIsProcessing(false);
    setIsLoading(false);
    setLocalError(null);
    setRetryAction(null);
    setCountdown(0);
    setProcessedPages([]);
    setStudyContent(null);
    setChatHistory([]);
    setCurrentSessionId(null);
    setSessionRecovered(false); // Reset del flag di recupero
  };
  
  const handleRetry = () => {
    if (!retryAction) return;
    
    const actionToRetry = retryAction;
    setLocalError(null);
    setRetryAction(null);
    setCountdown(0);
    
    actionToRetry();
  };

  const handleSaveSession = useCallback(async (): Promise<void> => {
    if (!studyContent || processedPages.length === 0) return;
    if (!user) {
        setConfirmation({
          title: "Accesso Richiesto",
          message: "Devi effettuare l'accesso per salvare le tue sessioni di studio. Vuoi accedere o registrarti ora?",
          confirmText: "Accedi",
          cancelText: "Annulla",
          confirmButtonClass: 'bg-teal-500 hover:bg-teal-600',
          onConfirm: () => {
            setConfirmation(null);
            setAuthView('login');
          },
          onCancel: () => {
            setConfirmation(null);
          }
        });
        return;
    }

    setIsLoading(true);
  
    return new Promise(async (resolve) => {
      if (!currentSessionId) {
          setPrompt({
              title: "Salva Sessione di Studio",
              message: "Inserisci un titolo per questa sessione:",
              defaultValue: studyContent?.title || 'Sessione di Studio',
              confirmText: "Salva",
              onConfirm: async (title) => {
                  setPrompt(null);
                  if (!title.trim()) {
                      setIsProcessingComplete(true);
                      resolve();
                      return;
                  };
  
                  const session = {
                      title,
                      pages: processedPages.map(p => ({ publicUrl: p.publicUrl || '' })), // Salva il numero corretto di pagine
                      content: studyContent,
                  };
                  const savedSession = await saveSessionToStorage(user, session);
                  setCurrentSessionId(savedSession.id);
                  // Aggiorna le stelle dopo aver salvato una nuova sessione
                  await refreshStars();
                  setIsLoading(false);
                  resolve();
              },
              onCancel: () => {
                  setPrompt(null);
                  setIsProcessingComplete(true);
                  resolve();
              }
          });
      } else {
          // Per sessioni esistenti, aggiorna direttamente senza chiedere il titolo
          try {
            const sessions = await getSessions(user);
            const currentSessionData = sessions.find(s => s.id === currentSessionId);
            
            const session = {
              id: currentSessionId,
              title: currentSessionData?.title || 'Sessione Aggiornata',
              pages: processedPages.map(p => ({ publicUrl: p.publicUrl || '' })), // Salva il numero corretto di pagine
              content: studyContent,
            };
            await saveSessionToStorage(user, session);
            
            // Feedback di successo
            setConfirmation({
              title: "Sessione Aggiornata",
              message: "La tua sessione è stata aggiornata con successo!",
              confirmText: "OK",
              onConfirm: () => setConfirmation(null),
              onCancel: () => setConfirmation(null)
            });
            
            setIsLoading(false);
            resolve();
          } catch(e) {
             setLocalError("Impossibile aggiornare la sessione: " + translateSupabaseError((e as Error).message));
             setIsLoading(false);
             resolve();
          } finally {
             setIsProcessingComplete(true);
          }
      }
    });
  }, [studyContent, processedPages, currentSessionId, user]);

  const handleShareSession = async () => {
    // Se l'utente non è loggato, mostra la modale di autenticazione
    if (!user) {
      setShowAuthRequiredModal(true);
      return;
    }

    // Se la sessione non è salvata, salvala automaticamente prima di condividere
    if (!currentSessionId) {
      await handleAutoSaveBeforeShare();
      return;
    }

    try {
      // Prima di condividere, imposta la sessione come pubblica
      if (studyContent) {
        await saveSessionToStorage(user, {
          id: currentSessionId,
          title: studyContent.title || 'Sessione di Studio',
          content: studyContent,
          pages: processedPages.map(p => ({ publicUrl: p.publicUrl || '' })), // Salva il numero corretto di pagine
          is_public: true
        });
      }

      const shareUrl = `${window.location.origin}${window.location.pathname}?session=${currentSessionId}`;
      
      // Testo coinvolgente e giocoso per la condivisione
      const shareText = `🎓✨ Ehi! Ho appena creato "${sessionTitle}" su AiTino e penso che potrebbe aiutarti tantissimo! 📚\n\n🚀 Con AiTino puoi studiare più velocemente grazie a:\n• Riassunti automatici intelligenti\n• Quiz personalizzati\n• Flashcard interattive\n• Mappe mentali\n\n💡 Clicca qui e scopri come rendere lo studio più facile e divertente: ${shareUrl}`;

      if (navigator.share) {
        await navigator.share({
          title: `${sessionTitle} - AiTino`,
          text: shareText,
          url: shareUrl
        });
      } else {
        // Fallback: copia negli appunti
        await navigator.clipboard.writeText(shareText);
        alert('Messaggio copiato negli appunti! Incollalo e condividilo con i tuoi amici per aiutarli a studiare meglio! 🎉');
      }
    } catch (error) {
      console.error('Errore durante la condivisione:', error);
      alert('Errore durante la condivisione della sessione.');
    }
  };

  const handleAutoSaveBeforeShare = async () => {
    if (!studyContent || !user) return;
    
    setPrompt({
      title: "Salva e Condividi",
      message: "Per condividere questa sessione devi prima salvarla. Inserisci un titolo:",
      confirmText: "Salva e Condividi",
      onConfirm: async (title) => {
        setPrompt(null);
        if (!title.trim()) return;
        
        setIsLoading(true);
        try {
          const session = {
          title,
          pages: processedPages.map(p => ({ publicUrl: p.publicUrl || '' })), // Salva il numero corretto di pagine
          content: studyContent,
        };
          const savedSession = await saveSessionToStorage(user, session);
          setCurrentSessionId(savedSession.id);
          // Aggiorna le stelle dopo aver salvato una nuova sessione
          await refreshStars();
          
          // Ora procedi con la condivisione
          await shareSessionAfterSave(savedSession.id, title);
        } catch (e) {
          setLocalError("Impossibile salvare la sessione. Riprova.");
        } finally {
          setIsLoading(false);
        }
      },
      onCancel: () => {
        setPrompt(null);
      }
    });
  };

  const shareSessionAfterSave = async (sessionId: string, sessionTitle: string) => {
    try {
      // Prima di condividere, imposta la sessione come pubblica
      if (studyContent) {
        await saveSessionToStorage(user!, {
          id: sessionId,
          title: sessionTitle,
          content: studyContent,
          pages: processedPages.map(p => ({ publicUrl: p.publicUrl || '' })), // Salva il numero corretto di pagine
          is_public: true
        });
      }

      const shareUrl = `${window.location.origin}${window.location.pathname}?session=${sessionId}`;
      
      // Testo coinvolgente e giocoso per la condivisione
      const shareText = `🎓✨ Ehi! Ho appena creato "${sessionTitle}" su AiTino e penso che potrebbe aiutarti tantissimo! 📚\n\n🚀 Con AiTino puoi studiare più velocemente grazie a:\n• Riassunti automatici intelligenti\n• Quiz personalizzati\n• Flashcard interattive\n• Mappe mentali\n\n💡 Clicca qui e scopri come rendere lo studio più facile e divertente: ${shareUrl}`;

      if (navigator.share) {
        await navigator.share({
          title: `${sessionTitle} - AiTino`,
          text: shareText,
          url: shareUrl
        });
      } else {
        // Fallback: copia negli appunti
        await navigator.clipboard.writeText(shareText);
        alert('Messaggio copiato negli appunti! Incollalo e condividilo con i tuoi amici per aiutarli a studiare meglio! 🎉');
      }
    } catch (error) {
      console.error('Errore durante la condivisione:', error);
      alert('Errore durante la condivisione della sessione.');
    }
  };

  const handleStartNewSession = () => {
    const hasUnsavedContent = mainView === 'studying' && studyContent && !currentSessionId && !!user;
    const hasContentToReset = processedPages.length > 0 || (mainView === 'studying' && studyContent);

    if (hasUnsavedContent) {
      setConfirmation({
        title: "Salvare sessione corrente?",
        message: "Vuoi salvare la sessione di studio corrente prima di iniziarne una nuova?",
        confirmText: "Salva e continua",
        cancelText: "Non salvare",
        confirmButtonClass: 'bg-teal-500 hover:bg-teal-600',
        onConfirm: () => {
          setConfirmation(null);
          setPrompt({
            title: "Salva Sessione di Studio",
            message: "Inserisci un titolo per questa sessione:",
            confirmText: "Salva e Inizia",
            onConfirm: async (title) => {
                setPrompt(null);
                if (!title.trim() || !user) return;
                
                setIsLoading(true);
                try {
                    const session = {
                        title,
                        pages: processedPages.map(p => ({ publicUrl: p.publicUrl || '' })), // Salva il numero corretto di pagine
                        content: studyContent!,
                    };
                    await saveSessionToStorage(user, session);
                    // Aggiorna le stelle dopo aver salvato una nuova sessione
                    await refreshStars();
                    resetStateAndGoToUpload();
                } catch (e) {
                    setLocalError("Impossibile salvare la sessione. Riprova.");
                } finally {
                    setIsLoading(false);
                }
            },
            onCancel: () => {
                setPrompt(null);
            }
          });
        },
        onCancel: () => {
            resetStateAndGoToUpload();
            setConfirmation(null);
        },
      });
    } else if (hasContentToReset) {
      setConfirmation({
        title: "Iniziare una nuova sessione?",
        message: "Sei sicuro di voler iniziare una nuova sessione? La sessione attuale verrà terminata.",
        confirmText: "Sì, inizia",
        onConfirm: () => {
          resetStateAndGoToUpload();
          setConfirmation(null);
        },
        onCancel: () => setConfirmation(null),
      });
    } else {
      resetStateAndGoToUpload();
    }
  };


  const handleLoadSession = useCallback((session: StudySession) => {
    // Non carichiamo più le immagini delle pagine
    setProcessedPages([]);
    setStudyContent(session.content);
    setSessionTitle(session.content?.title || session.title || '');
    setCurrentSessionId(session.id);
    setChatHistory([]);
    setActiveTab('summary');
    navigateTo('studying');
  }, [navigateTo]);

  const handleUpdateSummaryHtml = useCallback((html: string) => {
    setStudyContent(prev => prev ? { ...prev, summaryHtml: html } : null);
  }, []);
  
  const handleMenuClick = () => {
    setIsUserMenuOpen(prev => !prev);
  };

  const handleAuthRequest = (mode: 'login' | 'register') => {
    setAuthView(mode);
    setIsUserMenuOpen(false);
  }

  const handleLogoutConfirm = () => {
    setConfirmation({
      title: 'Conferma Logout',
      message: 'Sei sicuro di voler uscire dal tuo account?',
      confirmText: 'Esci',
      cancelText: 'Annulla',
      onConfirm: () => {
        // Chiudi immediatamente la modale
        setConfirmation(null);
        // Esegui il logout
        signOut().then(() => {
          // Mostra feedback di successo
          setLogoutFeedback(true);
          setTimeout(() => setLogoutFeedback(false), 3000);
        }).catch((error) => {
          console.error('Errore durante il logout:', error);
        });
      },
      onCancel: () => setConfirmation(null),
      confirmButtonClass: 'bg-red-500 hover:bg-red-600'
    });
  };

  const renderMainContent = () => {
    switch(mainView) {
      case 'upload':
        return renderUploadView();
      case 'studying':
        return renderStudyView();
      case 'library':
        return <LibraryView onLoadSession={handleLoadSession} onClose={goBack} onLoginRequest={() => handleAuthRequest('login')} />;
      case 'credits':
        return <CreditsView onClose={goBack} />;
      default:
        return renderUploadView();
    }
  }

  const renderUploadView = () => (
    <>
      <div className="text-center">
        <h2 className="text-3xl md:text-4xl font-extrabold text-slate-800 mb-1">Che la magia dello studio abbia inizio!</h2>
        <p className="text-slate-600 max-w-2xl mx-auto mb-6">Carica le foto delle tue pagine. AiTino le trasformerà in potenti strumenti di studio!</p>
      </div>
      <div className="mb-6"><PageGallery pages={processedPages} onFileSelect={handleFileSelect} onRemovePage={handleRemovePage} disabled={isLoading || isAIProcessing} isProcessing={isProcessing} /></div>
      
      {processedPages.length > 0 && (
        <div className="text-center">
          <button onClick={handleStartStudy} disabled={isLoading || isAIProcessing || isProcessing} className="px-10 py-4 text-lg bg-gradient-to-br from-green-400 to-teal-500 text-white font-bold rounded-full shadow-xl shadow-green-500/30 hover:shadow-2xl hover:from-green-500 hover:to-teal-600 transition-all transform hover:-translate-y-1 focus:-translate-y-1 disabled:from-slate-300 disabled:to-slate-400 disabled:shadow-none disabled:transform-none disabled:cursor-not-allowed">
            Studia Ora ({processedPages.length} {processedPages.length === 1 ? 'pagina' : 'pagine'})
          </button>
        </div>
      )}
      <div className="mt-6 text-center text-slate-500"><span>Aitino è un progetto di Martina Russolillo e Paolo Russolillo</span></div>
    </>
  );

  const renderStudyView = () => (
    studyContent ?
      <StudyAids 
        content={studyContent} 
        activeTab={activeTab}
        chatHistory={chatHistory} 
        onSendMessage={handleSendMessage} 
        isAnswering={isAnswering} 
        onUpdateSummary={handleUpdateSummaryHtml}
        currentSessionId={currentSessionId}
        sessionTitle={sessionTitle}
      />
    : <div className="text-center p-8 text-slate-600">Nessun contenuto di studio da visualizzare. <button onClick={resetStateAndGoToUpload} className="text-teal-600 font-bold">Inizia una nuova sessione</button>.</div>
  );
  
  const renderSplashView = () => (
      <div 
        className="fixed inset-0 z-50 flex flex-col items-center justify-center text-center p-8"
      >
        <img 
          src={logoAitino} 
          alt="AiTino gattino mago" 
          className="w-48 h-48 md:w-56 md:w-56 mb-6 drop-shadow-2xl animate-fade-in-down animate-cauldron-bob" 
        />
        <h1 
          className="text-6xl md:text-7xl font-extrabold text-slate-800 mb-3 animate-fade-in-down tracking-widest" 
          style={{ animationDelay: '0.2s', textShadow: '2px 2px 4px rgba(0,0,0,0.1)', fontFamily: 'Fredoka, sans-serif', fontWeight: '700' }}
        >
          AiTINO
        </h1>
        <p 
          className="text-lg md:text-xl text-slate-600 mb-10 animate-fade-in-up" 
          style={{ animationDelay: '0.4s' }}
        >
          Il tuo assistente magico per lo studio!
        </p>
        <button 
          onClick={() => setMainView('upload')} 
          className="px-10 py-4 text-xl bg-gradient-to-br from-yellow-400 to-orange-500 text-white font-bold rounded-full shadow-xl shadow-yellow-500/40 hover:shadow-2xl hover:from-yellow-500 hover:to-orange-600 transition-all transform hover:-translate-y-1 focus:-translate-y-1 animate-fade-in-up animate-pulse-grow" 
          style={{ animationDelay: '0.6s' }}
        >
          Inizia l'Avventura ✨
        </button>
      </div>
  );

  const isChatViewActive = mainView === 'studying' && activeTab === 'qa';

  return (
    <div className="flex flex-col font-sans" style={{ height: 'var(--app-height, 100vh)' }}>
      <AnimatedBackground />

      {mainView === 'splash' ? (
        renderSplashView()
      ) : (
        <>
            {imageToCrop && <CornerSelector imageUrl={imageToCrop.url} onConfirm={handleCropConfirm} onCancel={handleCropCancel} />}
            
            {!imageToCrop && (
                <>
                    <Header 
                        onUserClick={handleMenuClick}
                        isLoggedIn={!!user}
                        userPoints={user ? stars : 0}
                        onLoginClick={() => setAuthView('login')}
                        onRegisterClick={() => setAuthView('register')}
                    />
                    <main className="flex-1 relative z-10 overflow-hidden flex flex-col pb-20">
                        {isAIProcessing ? (
                        <MiniGame 
                          message="Sto leggendo le pagine"
                          description="Mentre aspetti, divertiti con questo mini-gioco!"
                          isProcessingComplete={isProcessingComplete}
                          customCharacterSvg={dinoAitino}
                          onGameComplete={() => {
                            setIsAIProcessing(false);
                            setIsProcessingComplete(false);
                          }}
                        />
                        ) : isLoading ? (
                        <Loader 
                          message="Caricamento in corso..."
                          description="Attendere prego..."
                        />
                        ) : (
                            <div className="container mx-auto p-4 md:p-8 flex-1 overflow-y-auto">
                            <div>
                        {(mainView === 'studying' || (mainView === 'upload' && processedPages.length > 0)) && (
                        <div className="flex flex-wrap justify-end gap-2 mb-4">
                            <div className="flex gap-2">
                                {mainView === 'studying' && studyContent && (
                                    <button
                                    onClick={!isAudioReady || isAudioGenerating ? (e) => {
                                        e.preventDefault();
                                        setShowAudioWaitMessage(true);
                                        setTimeout(() => setShowAudioWaitMessage(false), 3000);
                                    } : handleSaveSession}
                                    className={`flex items-center gap-2 px-4 py-2 text-sm font-semibold rounded-full shadow-md transition-all transform ${
                                        (isAudioReady && !isAudioGenerating)
                                        ? 'bg-teal-500 hover:bg-teal-600 text-white hover:shadow-lg hover:scale-105'
                                        : 'bg-gray-300 text-gray-500 cursor-not-allowed'
                                    }`}
                                    aria-label={(isAudioReady && !isAudioGenerating) ? "Salva Sessione" : "Attendi l'audio per salvare"}
                                    title={(isAudioReady && !isAudioGenerating) ? "Salva Sessione" : "Attendi l'audio per salvare"}
                                    >
                                    <SaveIcon className="w-5 h-5"/>
                                    <span>Salva Sessione</span>
                                    </button>
                                )}
                                <button
                                onClick={handleStartNewSession}
                                className="flex items-center gap-2 px-4 py-2 bg-white/80 backdrop-blur-sm text-sm text-slate-700 font-semibold rounded-full shadow-md hover:bg-white hover:shadow-lg transition-all transform hover:scale-105"
                                aria-label="Inizia una nuova sessione di studio"
                                >
                                <PlusCircleIcon className="w-5 h-5"/>
                                <span>Nuova Sessione</span>
                                </button>
                            </div>
                            {mainView === 'studying' && studyContent && (
                                <div className="w-full sm:w-auto flex justify-end">
                                    <button
                                    onClick={!isAudioReady || isAudioGenerating ? (e) => {
                                        e.preventDefault();
                                        setShowAudioWaitMessage(true);
                                        setTimeout(() => setShowAudioWaitMessage(false), 3000);
                                    } : handleShareSession}
                                    className={`flex items-center gap-2 px-4 py-2 text-sm font-semibold rounded-full shadow-md transition-all transform w-full sm:w-auto ${
                                        (isAudioReady && !isAudioGenerating)
                                        ? 'bg-white/80 backdrop-blur-sm text-slate-700 hover:bg-white hover:shadow-lg hover:scale-105 border-2 border-teal-400 hover:border-teal-500'
                                        : 'bg-gray-300 text-gray-500 cursor-not-allowed border-2 border-gray-300'
                                    }`}
                                    aria-label={(isAudioReady && !isAudioGenerating) ? "Condividi Sessione" : "Attendi l'audio per condividere"}
                                    title={(isAudioReady && !isAudioGenerating) ? "Condividi Sessione" : "Attendi l'audio per condividere"}
                                    >
                                    <span>👥</span>
                                    <span className="font-semibold">Aiuta un amico a studiare</span>
                                    </button>
                                </div>
                            )}
                        </div>
                        )}
                    
                        <div className={`bg-white/80 backdrop-blur-sm rounded-2xl shadow-lg p-4 sm:p-6 md:p-8 transition-all duration-500 flex flex-col overflow-y-auto overflow-x-hidden ${mainView !== 'upload' ? 'flex-1' : ''}`} style={{height: mainView === 'studying' && activeTab === 'qa' ? '85%' : 'auto'}}>
                        {localError && (
                            <div className="text-center text-red-500 bg-red-50 p-4 rounded-lg m-4">
                            <p className="font-semibold">Oh no! Si è verificato un errore</p>
                            <p>{localError}</p>
                            {retryAction ? (
                                <button
                                    onClick={handleRetry}
                                    disabled={countdown > 0}
                                    className="mt-4 px-4 py-2 bg-red-500 text-white rounded-md hover:bg-red-600 transition disabled:bg-red-300 disabled:cursor-not-allowed"
                                >
                                    {countdown > 0 ? `Riprova tra ${countdown}...` : "Riprova"}
                                </button>
                            ) : (
                                <button onClick={resetStateAndGoToUpload} className="mt-4 px-4 py-2 bg-red-500 text-white rounded-md hover:bg-red-600 transition">Ricomincia</button>
                            )}
                            </div>
                        )}
                        {!error && renderMainContent()}
                            </div>
                            </div>
                            </div>
                        )}
                    </main>

                    {!isLoading && !isAIProcessing && (mainView === 'studying' || mainView === 'upload') && (
                        <div className="relative z-20">
                            <BottomNavBar 
                                activeTab={activeTab}
                                setActiveTab={handleTabChange}
                                isStudyView={mainView === 'studying'}
                            />
                        </div>
                    )}
                </>
            )}

            {isUserMenuOpen && (
                <div ref={menuRef}>
                    <UserMenu
                        onNavigate={(view) => {
                            navigateTo(view as MainView);
                            setIsUserMenuOpen(false);
                        }}
                        onNewSession={() => {
                            handleStartNewSession();
                            setIsUserMenuOpen(false);
                        }}
                        onAuthClick={handleAuthRequest}
                        onClose={() => setIsUserMenuOpen(false)}
                        onLogoutConfirm={handleLogoutConfirm}
                    />
                </div>
            )}
        </>
      )}
      {authView && (
        <AuthView 
            initialMode={authView}
            onClose={() => setAuthView(null)}
        />
      )}
      {confirmation && (
        <ConfirmationModal
          isOpen={!!confirmation}
          title={confirmation.title}
          message={confirmation.message}
          confirmText={confirmation.confirmText}
          cancelText={confirmation.cancelText}
          onConfirm={confirmation.onConfirm}
          onCancel={confirmation.onCancel}
          confirmButtonClass={confirmation.confirmButtonClass}
        />
      )}
      {prompt && (
        <PromptModal
          isOpen={!!prompt}
          title={prompt.title}
          message={prompt.message}
          confirmText={prompt.confirmText}
          onConfirm={prompt.onConfirm}
          onCancel={prompt.onCancel}
        />
      )}
      {logoutFeedback && (
        <div className="fixed top-4 right-4 z-[110] bg-green-500 text-white px-6 py-3 rounded-lg shadow-lg animate-fade-in-fast">
          <div className="flex items-center gap-2">
            <svg className="w-5 h-5" fill="none" stroke="currentColor" viewBox="0 0 24 24">
              <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M5 13l4 4L19 7" />
            </svg>
            <span className="font-medium">Logout effettuato con successo!</span>
          </div>
        </div>
      )}
      {showRecoveryMessage && (
        <div className="fixed top-4 right-4 z-[110] bg-blue-500 text-white px-6 py-3 rounded-lg shadow-lg animate-fade-in-fast">
          <div className="flex items-center gap-2">
            <svg className="w-5 h-5" fill="none" stroke="currentColor" viewBox="0 0 24 24">
              <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M4 4v5h.582m15.356 2A8.001 8.001 0 004.582 9m0 0H9m11 11v-5h-.581m0 0a8.003 8.003 0 01-15.357-2m15.357 2H15" />
            </svg>
            <span className="font-medium">Sessione recuperata automaticamente! 🎉</span>
          </div>
        </div>
      )}
      {showAudioWaitMessage && (
        <div className="fixed top-4 right-4 z-[110] bg-orange-500 text-white px-6 py-3 rounded-lg shadow-lg animate-fade-in-fast">
          <div className="flex items-center gap-2">
            <svg className="w-5 h-5" fill="none" stroke="currentColor" viewBox="0 0 24 24">
              <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M12 9v2m0 4h.01m-6.938 4h13.856c1.54 0 2.502-1.667 1.732-2.5L13.732 4c-.77-.833-1.964-.833-2.732 0L3.732 16.5c-.77.833.192 2.5 1.732 2.5z" />
            </svg>
            <span className="font-medium">Attendi che l'audio sia pronto! 🎵</span>
          </div>
        </div>
      )}
      <AuthRequiredModal
        isOpen={showAuthRequiredModal}
        onClose={() => setShowAuthRequiredModal(false)}
        onLogin={() => {
          setShowAuthRequiredModal(false);
          setAuthView('login');
        }}
        onRegister={() => {
          setShowAuthRequiredModal(false);
          setAuthView('register');
        }}
      />

    </div>
  );
}