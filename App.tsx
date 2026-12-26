import React, { useState, useCallback, useEffect, useRef, lazy, Suspense } from 'react';

import { Header } from './components/Header';
import { AiTinoCharacter } from './components/AiTinoCharacter';
import { PageGallery } from './components/PageGallery';
import { StudyAids } from './components/StudyAids';
import { Loader } from './components/Loader';
import { StudyWait } from './components/StudyWait';
import { pageOutline } from './services/pageOutline';
import { processImageWithCorners } from './services/imageProcessor';
import { AiRequestError, generateStudyAids, startChatSession, sendChatMessage, endChatSession, DEFAULT_STUDY_PAGES, fetchStudyPermissions } from './services/aiService';
import type { ChatMessage, StudyContent, ProcessedPage, Point, StudySession } from './types';
import { PlusCircleIcon, SaveIcon } from './components/IconComponents';
import { CornerSelector } from './components/CornerSelector';
import { AnimatedBackground } from './components/AnimatedBackground';
import { resizeImage } from './services/imageResizer';
import { LibraryView } from './components/LibraryView';
import { saveSession as saveSessionToStorage, getSessionById } from './services/storageService';
import { UserMenu } from './components/UserMenu';
import { CreditsView } from './components/CreditsView';
import { AdminView } from './components/AdminView';
import { BottomNavBar, ActiveTab } from './components/BottomNavBar';
import { ConfirmationModal } from './components/ConfirmationModal';
import { PromptModal } from './components/PromptModal';
import { AuthRequiredModal } from './components/AuthRequiredModal';
import { useAuth } from './components/AuthContext';
import { AuthView } from './components/AuthView';
import { translateSupabaseError } from './utils/errorTranslations';
import { useUserStars } from './services/starsService';
import { 
  saveCurrentSession, 
  loadCurrentSession, 
  clearCurrentSession, 
  setupPageRefreshWarning 
} from './services/sessionPersistence';
import { analytics } from './services/analytics';

const Runner = lazy(() =>
  import('./components/MiniGame').then((m) => ({ default: m.MiniGame })),
);

type MainView = 'splash' | 'upload' | 'studying' | 'library' | 'credits' | 'admin' | 'game' | 'wait';

interface ImageToCrop {
    url: string;
    bitmap: ImageBitmap;
    points: Point[];
}

const MAX_FILE_SIZE_MB = 20;
const MAX_FILE_SIZE_BYTES = MAX_FILE_SIZE_MB * 1024 * 1024;

function describeAiError(error: unknown) {
  return error instanceof AiRequestError ? error : new AiRequestError('Non è stato possibile completare la richiesta. Riprova.');
}

export default function App() {
  const { user, session, signOut, loading } = useAuth();
  const { stars, refreshStars } = useUserStars();
  const [mainView, setMainView] = useState<MainView>('upload'); // 'splash' disabilitata temporaneamente
  const [previousMainView, setPreviousMainView] = useState<MainView>('upload');
  const [activeTab, setActiveTab] = useState<ActiveTab>('summary');
  
  const [isProcessing, setIsProcessing] = useState<boolean>(false);
  const [isLoading, setIsLoading] = useState<boolean>(false); // For general loading
  const [isAIProcessing, setIsAIProcessing] = useState<boolean>(false); // For AI image processing
  const [isProcessingComplete, setIsProcessingComplete] = useState<boolean>(false);
  const [localError, setLocalError] = useState<string | null>(null);
  const [studyError, setStudyError] = useState<AiRequestError | null>(null);
  const [chatError, setChatError] = useState<{ error: AiRequestError; question: string } | null>(null);
  const [retryAt, setRetryAt] = useState(0);
  const [rejectedToken, setRejectedToken] = useState<string | null>(null);
  const studyRunning = useRef(false);
  const chatRunning = useRef(false);
  const chatRevision = useRef(0);
  
  const [processedPages, setProcessedPages] = useState<ProcessedPage[]>([]);
  const accessToken = session?.access_token;
  const [pageLimit, setPageLimit] = useState<{ token?: string; maxPages: number; allowAudio: boolean }>();
  const maxPages = pageLimit && pageLimit.token === accessToken ? pageLimit.maxPages : DEFAULT_STUDY_PAGES;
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
  const [sessionRestored, setSessionRestored] = useState(false);
  const [showRecoveryMessage, setShowRecoveryMessage] = useState(false);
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
    defaultValue?: string;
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

  // Limite di pagine in base al ruolo dell'iscritto (dal server).
  useEffect(() => {
    if (loading) return;
    const controller = new AbortController();
    fetchStudyPermissions(accessToken, controller.signal).then((limits) => {
      if (!controller.signal.aborted) setPageLimit(limits ? { token: accessToken, ...limits } : undefined);
    });
    return () => controller.abort();
  }, [accessToken, loading, mainView]);

  // Recupero automatico della sessione al caricamento
  useEffect(() => {
    const savedSession = loadCurrentSession();
    setSessionRestored(true);
    if (savedSession) {
      setProcessedPages(savedSession.processedPages);
      setStudyContent(savedSession.studyContent);
      setSessionTitle(savedSession.studyContent?.title || '');
      setChatHistory(savedSession.chatHistory);
      setCurrentSessionId(savedSession.currentSessionId);
      setActiveTab(savedSession.activeTab as ActiveTab);
      
      if (savedSession.studyContent) {
        setMainView('studying');
        startChatSession(savedSession.studyContent.fullText, savedSession.chatHistory);
      }
      
      setShowRecoveryMessage(true);
      const timer = setTimeout(() => setShowRecoveryMessage(false), 5000);
      return () => clearTimeout(timer);
    }
  }, []);

  // L'area di amministrazione non è collegata dai menu utente: si raggiunge
  // solo da un URL dedicato (es. https://aitino.russolillo.com/admin).
  useEffect(() => {
    if (/(?:^|\/)admin\/?$/.test(window.location.pathname)) {
      setMainView('admin');
      setPreviousMainView('upload');
    }
  }, []);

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
    if (!sessionRestored) return;
    if (processedPages.length > 0 || studyContent || chatHistory.length > 0) {
      saveCurrentSession({
        processedPages,
        studyContent,
        chatHistory,
        currentSessionId,
        activeTab
      });
    } else {
      clearCurrentSession();
    }
  }, [processedPages, studyContent, chatHistory, currentSessionId, activeTab, sessionRestored]);

  // Setup avviso per aggiornamento pagina
  useEffect(() => {
    const hasUnsavedContent = () => {
      return processedPages.length > 0 || studyContent !== null || chatHistory.length > 0;
    };
    
    const removeWarning = setupPageRefreshWarning(hasUnsavedContent);
    
    return removeWarning;
  }, [processedPages, studyContent, chatHistory]);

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
    if (!retryAt) return;
    const timer = setTimeout(() => setRetryAt(0), Math.max(0, retryAt - Date.now()));
    return () => clearTimeout(timer);
  }, [retryAt]);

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

  // Chiudendo la dashboard si ripulisce l'URL dedicato, così un refresh non la
  // riapre e non resta nell'area di amministrazione.
  const closeAdmin = useCallback(() => {
    window.history.replaceState(
      {},
      document.title,
      window.location.pathname.replace(/\/admin\/?$/, '/') || '/',
    );
    goBack();
  }, [goBack]);

  useEffect(() => {
      // Chiudi solo se login riuscito (utente presente e non in caricamento)
      if (user && authView && !loading && session?.access_token !== rejectedToken) {
          setAuthView(null);
      }
  }, [user, authView, loading, session?.access_token, rejectedToken]);

  const needsLogin = !session || session.access_token === rejectedToken;
  const rememberAiError = useCallback((error: AiRequestError) => {
    if (error.retryAt) setRetryAt(previous => Math.max(previous, error.retryAt));
    if (error.status === 401) setRejectedToken(session?.access_token ?? null);
  }, [session?.access_token]);

  const handleFileSelect = useCallback(async (file: File, outline?: Point[]) => {
    if (imageToCrop) imageToCrop.bitmap.close();
    setImageToCrop(null);
    setIsProcessing(true);
    setLocalError(null);
    setStudyError(previous => previous?.status === 401 ? previous : null);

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
        const {bitmap} = resizedImage;
        const corners = outline ?? pageOutline(bitmap, bitmap.width, bitmap.height) ??
          [{x:0,y:0},{x:1,y:0},{x:1,y:1},{x:0,y:1}];
        setImageToCrop({...resizedImage, points: corners.map(p => ({x:p.x*(bitmap.width-1), y:p.y*(bitmap.height-1)}))});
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
    setStudyError(previous => previous?.status === 401 ? previous : null);
  }, []);

  const handleStartStudy = useCallback(async () => {
    if (!processedPages.length || studyRunning.current || isAIProcessing || loading || retryAt > Date.now()) return;
    if (studyError?.status === 401 && needsLogin) {
      setAuthView('login');
      return;
    }
    studyRunning.current = true;

    // Track study session start
    analytics.trackStudyAction('study_session_start');

    setIsAIProcessing(true);
    navigateTo('wait');
    setIsProcessingComplete(false);
    setLocalError(null);
    setStudyError(null);

    try {
      const imagesBase64 = processedPages.map(p => p.base64);
      const { title, fullText, summary, flashcards, quiz, keyPoints } = await generateStudyAids(imagesBase64);

      setStudyContent({ title, fullText, summary, flashcards, quiz, keyPoints });
      setSessionTitle(title || 'Sessione di Studio');
      setCurrentSessionId(null);
      setActiveTab('summary');
      setChatError(null);
      chatRevision.current++;

      startChatSession(fullText);
      setChatHistory([]);
      
      setIsProcessingComplete(true);
      analytics.trackStudyAction('study_content_generated');
    } catch (e) {
      const failure = describeAiError(e);
      rememberAiError(failure);
      setStudyError(failure);
      setIsAIProcessing(false);
      setMainView(view => view === 'wait' || view === 'game' ? 'upload' : view);
    } finally {
      studyRunning.current = false;
    }
  }, [processedPages, isAIProcessing, loading, retryAt, studyError, needsLogin, navigateTo, rememberAiError]);

  const handleSendMessage = useCallback(async (message: string) => {
    if (chatRunning.current || loading) return;
    if ((chatError?.error.status === 401 && needsLogin) || retryAt > Date.now()) {
      setChatError({ error: chatError?.error ?? new AiRequestError('Attendi prima di inviare un’altra domanda.'), question: message });
      if (chatError?.error.status === 401 && needsLogin) setAuthView('login');
      return;
    }
    chatRunning.current = true;
    const revision = chatRevision.current;
    
    // Track chat message
    analytics.trackChatMessage('user');
    
    setIsAnswering(true);
    setChatError(null);
    const newUserMessage: ChatMessage = { role: 'user', text: message };
    setChatHistory(prev => [...prev, newUserMessage]);
    
    try {
        const text = await sendChatMessage(message);
        if (chatRevision.current === revision) setChatHistory(prev => [...prev, { role: 'model', text }]);
    } catch (e) {
        if (chatRevision.current !== revision) return;
        const failure = describeAiError(e);
        rememberAiError(failure);
        setChatHistory(prev => prev.at(-1) === newUserMessage ? prev.slice(0, -1) : prev);
        setChatError({ error: failure, question: message });
    } finally {
        chatRunning.current = false;
        setIsAnswering(false);
    }
}, [loading, chatError, needsLogin, retryAt, rememberAiError]);


  const resetStateAndGoToUpload = () => {
    if (imageToCrop) imageToCrop.bitmap.close();
    chatRevision.current++;
    endChatSession();
    clearCurrentSession(); // Pulisce il localStorage
    setImageToCrop(null);
    setMainView('upload');
    setPreviousMainView('upload');
    setActiveTab('summary');
    setIsProcessing(false);
    setIsLoading(false);
    setLocalError(null);
    setStudyError(null);
    setChatError(null);
    setProcessedPages([]);
    setStudyContent(null);
    setChatHistory([]);
    setCurrentSessionId(null);
  };
  
  const handleSaveSession = useCallback(async (): Promise<void> => {
    if (!studyContent) return;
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

    const persist = async (title: string) => {
      if (!title.trim()) return;
      setLocalError(null);
      setIsLoading(true);
      try {
        const saved = await saveSessionToStorage(user, {
          id: currentSessionId ?? undefined,
          title: title.trim(),
          pages: processedPages.length ? processedPages.map(p => ({ publicUrl: p.publicUrl || '' })) : undefined,
          content: studyContent,
        });
        setCurrentSessionId(saved.id);
        setSessionTitle(saved.title);
        if (!currentSessionId) void refreshStars().catch(() => {});
      } catch (e) {
        setLocalError('Impossibile salvare la sessione. ' + (e instanceof Error ? translateSupabaseError(e.message) : 'Riprova.'));
      } finally {
        setIsLoading(false);
      }
    };

    if (currentSessionId) {
      await persist(sessionTitle || studyContent.title || 'Sessione di Studio');
    } else {
      setPrompt({
        title: 'Salva Sessione di Studio',
        message: 'Inserisci un titolo per questa sessione:',
        defaultValue: studyContent.title || 'Sessione di Studio',
        confirmText: 'Salva',
        onConfirm: (title) => { setPrompt(null); void persist(title); },
        onCancel: () => setPrompt(null),
      });
    }
  }, [studyContent, processedPages, currentSessionId, user, sessionTitle, refreshStars]);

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
          pages: processedPages.length ? processedPages.map(p => ({ publicUrl: p.publicUrl || '' })) : undefined,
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
      if (!(error instanceof DOMException && error.name === 'AbortError'))
        setLocalError('Impossibile condividere la sessione. Riprova.');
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
          pages: processedPages.length ? processedPages.map(p => ({ publicUrl: p.publicUrl || '' })) : undefined,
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
      if (!(error instanceof DOMException && error.name === 'AbortError'))
        setLocalError('Impossibile condividere la sessione. Riprova.');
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
    setChatError(null);
    chatRevision.current++;
    startChatSession(session.content.fullText);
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
        }).catch(() => {
          setLocalError('Impossibile uscire dall’account. Riprova.');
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
      case 'admin':
        return <AdminView onClose={closeAdmin} />;
      default:
        return renderUploadView();
    }
  }

  const renderUploadView = () => (
    <>
      <div className="text-center">
        <h2 className="text-3xl md:text-4xl font-extrabold text-slate-800 mb-1">Carica le pagine e studia più veloce con Aitino.</h2>
        <p className="text-slate-600 max-w-2xl mx-auto mb-4">Carica le foto delle tue pagine. AiTino le trasformerà in potenti strumenti di studio!</p>
      </div>
      <div className="mb-6"><PageGallery pages={processedPages} maxPages={maxPages} onFileSelect={handleFileSelect} onRemovePage={handleRemovePage} disabled={isLoading || isAIProcessing} isProcessing={isProcessing} /></div>
      
      {processedPages.length > 0 && (
        <div className="text-center">
          {isAIProcessing ? (
            <button onClick={() => navigateTo('wait')} className="rounded-full bg-teal-800 px-6 py-3 font-bold text-white">
              {isProcessingComplete ? 'Materiale pronto: torna alla lezione' : 'Torna all’elaborazione'}
            </button>
          ) : (
          <button onClick={handleStartStudy} disabled={loading || isLoading || isAIProcessing || isProcessing || !!retryAt || studyError?.status === 400 || studyError?.status === 413} className="px-10 py-4 text-lg bg-gradient-to-br from-green-400 to-teal-500 text-white font-bold rounded-full shadow-xl shadow-green-500/30 hover:shadow-2xl hover:from-green-500 hover:to-teal-600 transition-all transform hover:-translate-y-1 focus:-translate-y-1 disabled:from-slate-300 disabled:to-slate-400 disabled:shadow-none disabled:transform-none disabled:cursor-not-allowed">
            {studyError?.status === 401 && needsLogin ? 'Accedi per studiare' : studyError && studyError.status !== 401 ? 'Riprova' : `Studia Ora (${processedPages.length} ${processedPages.length === 1 ? 'pagina' : 'pagine'})`}
          </button>
          )}
        </div>
      )}
      {studyContent && !isAIProcessing && (
        <button className="mt-3 self-center font-bold text-teal-800 underline" onClick={() => navigateTo('studying')}>Riapri il materiale di studio</button>
      )}
      <div className="mt-6 text-center text-slate-500"><span>Aitino è un progetto di Martina Russolillo e Paolo Russolillo</span></div>
      <div className="mt-5 border-t border-slate-200 pt-4 text-center">
        <button onClick={() => navigateTo('game')}
          className="rounded-full bg-amber-100 px-6 py-3 font-bold text-amber-950 transition-colors hover:bg-amber-200">
          Gioca alla Biblioteca sospesa
        </button>
      </div>
    </>
  );

  const renderStudyView = () => (
    studyContent ?
      <StudyAids 
        allowAudio={!!pageLimit && pageLimit.token === accessToken && pageLimit.allowAudio}
        content={studyContent} 
        activeTab={activeTab}
        chatHistory={chatHistory} 
        onSendMessage={handleSendMessage} 
        isAnswering={isAnswering} 
        onUpdateSummary={handleUpdateSummaryHtml}
        sessionTitle={sessionTitle}
      />
    : <div className="text-center p-8 text-slate-600">Nessun contenuto di studio da visualizzare. <button onClick={resetStateAndGoToUpload} className="text-teal-600 font-bold">Inizia una nuova sessione</button>.</div>
  );
  
  const renderSplashView = () => (
      <div 
        className="fixed inset-0 z-50 flex flex-col items-center justify-center text-center p-8"
      >
        <AiTinoCharacter 
          variant="logo"
          size={208}
          title="AiTino gattino mago"
          className="mb-6 drop-shadow-2xl animate-fade-in-down" 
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


  return (
    <div className="flex flex-col font-sans" style={{ height: 'var(--app-height, 100vh)' }}>
      <AnimatedBackground />

      {mainView === 'splash' ? (
        renderSplashView()
      ) : (
        <>
            {imageToCrop && <CornerSelector imageUrl={imageToCrop.url} initialPoints={imageToCrop.points} onConfirm={handleCropConfirm} onCancel={handleCropCancel} />}
            
            {!imageToCrop && (
                <>
                    <Header 
                        onHome={() => {
                          if (window.location.pathname !== '/') window.history.replaceState({}, '', '/');
                          setIsUserMenuOpen(false);
                          if (isProcessingComplete) setIsAIProcessing(false);
                          navigateTo('upload');
                        }}
                        onUserClick={handleMenuClick}
                        isLoggedIn={!!user}
                        userPoints={user ? stars : 0}
                        onLoginClick={() => setAuthView('login')}
                        onRegisterClick={() => setAuthView('register')}
                    />
                    <main className={`flex-1 min-h-0 relative z-10 overflow-hidden flex flex-col ${mainView === 'game' || mainView === 'wait' ? '' : 'pb-20'}`}>
                        {mainView === 'wait' || (mainView === 'game' && isAIProcessing) ? (
                        <StudyWait initiallyPlaying={mainView === 'game'} ready={isProcessingComplete} onOpen={() => {
                            setIsAIProcessing(false);
                            setIsProcessingComplete(false);
                            navigateTo('studying');
                          }}
                        />
                        ) : isLoading ? (
                        <Loader 
                          message="Caricamento in corso..."
                          description="Attendere prego..."
                        />
                        ) : mainView === 'game' ? (
                            <section className="flex-1 overflow-auto px-2 py-1">
                                <div className="mx-auto max-w-2xl">
                                    <button
                                        onClick={goBack}
                                        className="mb-3 inline-flex items-center gap-2 rounded-full bg-white/80 px-4 py-2 text-sm font-semibold text-slate-700 shadow-md hover:bg-white"
                                    >
                                        ← Torna indietro
                                    </button>
                                    <Suspense fallback={<Loader message="Preparo la pista..." description="AiTino sistema gli ultimi ostacoli." />}>
                                        <Runner />
                                    </Suspense>
                                </div>
                            </section>
                        ) : (
                            <div className="container mx-auto p-4 md:p-8 flex-1 overflow-y-auto">
                            <div>
                        {(mainView === 'studying' || (mainView === 'upload' && processedPages.length > 0)) && (
                        <div className="flex flex-wrap justify-end gap-2 mb-4">
                            <div className="flex gap-2">
                                {mainView === 'studying' && studyContent && (
                                    <button
                                    onClick={handleSaveSession}
                                    className="flex items-center gap-2 px-4 py-2 text-sm font-semibold rounded-full shadow-md transition-all bg-teal-500 hover:bg-teal-600 text-white hover:shadow-lg hover:scale-105"
                                    >
                                    <SaveIcon className="w-5 h-5"/>
                                    <span>Salva Sessione</span>
                                    </button>
                                )}
                                <button
                                onClick={handleStartNewSession}
                                disabled={isAIProcessing}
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
                                    onClick={handleShareSession}
                                    className="flex items-center gap-2 px-4 py-2 text-sm font-semibold rounded-full shadow-md transition-all w-full sm:w-auto bg-white/80 backdrop-blur-sm text-slate-700 hover:bg-white hover:shadow-lg hover:scale-105 border-2 border-teal-400 hover:border-teal-500"
                                    aria-label="Condividi Sessione"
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
                          <div role="alert" className="text-center text-red-800 bg-red-50 p-4 rounded-lg mb-4">
                            <p>{localError}</p>
                            <button onClick={() => setLocalError(null)} className="mt-2 underline">Chiudi avviso</button>
                          </div>
                        )}
                        {mainView === 'upload' && studyError && (studyError.status !== 401 || needsLogin) && (
                          <p role="alert" className="text-center text-red-800 bg-red-50 p-4 rounded-lg mb-4">{studyError.message}</p>
                        )}
                        {mainView === 'studying' && activeTab === 'qa' && chatError && (
                          <div className="text-center text-red-800 bg-red-50 p-4 rounded-lg mb-4">
                            <p role="alert">{chatError.error.status === 401 && !needsLogin ? 'Ora puoi inviare di nuovo la domanda.' : chatError.error.message}</p>
                            <p className="break-words">{chatError.question}</p>
                            <button
                              disabled={!!retryAt || loading}
                              onClick={() => chatError.error.status === 401 && needsLogin ? handleAuthRequest('login') : handleSendMessage(chatError.question)}
                              className="mt-2 underline disabled:opacity-50"
                            >
                              {chatError.error.status === 401 && needsLogin ? 'Accedi' : 'Riprova la domanda'}
                            </button>
                          </div>
                        )}
                        {retryAt > 0 && (mainView === 'upload' || (mainView === 'studying' && activeTab === 'qa')) && (
                          <p role="status" className="text-center text-slate-700 mb-3">
                            Puoi riprovare dalle {new Date(retryAt).toLocaleString('it-IT')}.
                          </p>
                        )}
                        {renderMainContent()}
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
