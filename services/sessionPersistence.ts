import type { ProcessedPage, StudyContent, ChatMessage } from '../types';

interface SessionData {
  processedPages: ProcessedPage[];
  studyContent: StudyContent | null;
  chatHistory: ChatMessage[];
  currentSessionId: string | null;
  activeTab: string;
  timestamp: number;
}

const SESSION_STORAGE_KEY = 'aitino_current_session';
const SESSION_EXPIRY_HOURS = 24; // Sessione valida per 24 ore

/**
 * Salva automaticamente la sessione corrente nel localStorage
 */
export const saveCurrentSession = (sessionData: Omit<SessionData, 'timestamp'>): void => {
  try {
    const dataToSave: SessionData = {
      ...sessionData,
      timestamp: Date.now()
    };
    
    localStorage.setItem(SESSION_STORAGE_KEY, JSON.stringify(dataToSave));
  } catch (error) {
    console.warn('Impossibile salvare la sessione nel localStorage:', error);
  }
};

/**
 * Recupera la sessione salvata dal localStorage
 */
export const loadCurrentSession = (): SessionData | null => {
  try {
    const savedData = localStorage.getItem(SESSION_STORAGE_KEY);
    if (!savedData) return null;
    
    const sessionData: SessionData = JSON.parse(savedData);
    
    // Verifica se la sessione è scaduta
    const now = Date.now();
    const sessionAge = now - sessionData.timestamp;
    const maxAge = SESSION_EXPIRY_HOURS * 60 * 60 * 1000; // Converti ore in millisecondi
    
    if (sessionAge > maxAge) {
      // Sessione scaduta, rimuovila
      clearCurrentSession();
      return null;
    }
    
    return sessionData;
  } catch (error) {
    console.warn('Impossibile caricare la sessione dal localStorage:', error);
    return null;
  }
};

/**
 * Rimuove la sessione salvata dal localStorage
 */
export const clearCurrentSession = (): void => {
  try {
    localStorage.removeItem(SESSION_STORAGE_KEY);
  } catch (error) {
    console.warn('Impossibile rimuovere la sessione dal localStorage:', error);
  }
};

/**
 * Verifica se esiste una sessione salvata
 */
export const hasCurrentSession = (): boolean => {
  const session = loadCurrentSession();
  return session !== null && (
    session.processedPages.length > 0 || 
    session.studyContent !== null || 
    session.chatHistory.length > 0
  );
};

/**
 * Aggiunge un listener per l'evento beforeunload per avvisare l'utente
 */
export const setupPageRefreshWarning = (hasUnsavedContent: () => boolean): (() => void) => {
  const handleBeforeUnload = (event: BeforeUnloadEvent) => {
    if (hasUnsavedContent()) {
      event.preventDefault();
      event.returnValue = 'Hai una sessione di studio in corso. Sei sicuro di voler uscire?';
      return event.returnValue;
    }
  };
  
  window.addEventListener('beforeunload', handleBeforeUnload);
  
  // Restituisce una funzione per rimuovere il listener
  return () => {
    window.removeEventListener('beforeunload', handleBeforeUnload);
  };
};