import React, { useState, useEffect } from 'react';
import { getSessions, deleteSession, saveSession } from '../services/storageService';
import type { StudySession } from '../types';
import { Loader } from './Loader';
import { Trash2Icon, BookOpenIcon, ChevronLeftIcon, EditIcon, ShareIcon } from './IconComponents';
import { useAuth } from './AuthContext';
import { ConfirmationModal } from './ConfirmationModal';
import { translateSupabaseError } from '../utils/errorTranslations';

interface LibraryViewProps {
  onLoadSession: (session: StudySession) => void;
  onClose: () => void;
  onLoginRequest: () => void;
}

export const LibraryView: React.FC<LibraryViewProps> = ({
  onLoadSession,
  onClose,
  onLoginRequest
}) => {
  const { user } = useAuth();
  const [sessions, setSessions] = useState<StudySession[]>([]);
  const [isLoading, setIsLoading] = useState(true);
  const [deletingId, setDeletingId] = useState<string | null>(null);
  const [sessionToDelete, setSessionToDelete] = useState<string | null>(null);
  const [editingSession, setEditingSession] = useState<string | null>(null);
  const [newTitle, setNewTitle] = useState<string>('');

  const fetchSessions = async () => {
    if (!user) return;
    setIsLoading(true);
    try {
      const userSessions = await getSessions(user);
      setSessions(userSessions);
      console.log('[LIB] fetchSessions ok:', userSessions.map(s => s.id));
    } catch (error) {
      console.error('[LIB] Errore nel caricamento delle sessioni:', error);
    } finally {
      setIsLoading(false);
    }
  };

  useEffect(() => {
    if (user) {
      fetchSessions();
    } else {
      setIsLoading(false);
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [user]);

  const handleDeleteClick = (sessionId: string) => {
    console.log('[UI] handleDeleteClick CALLED', { sessionId, userId: user?.id });

    if (!user) {
      alert('Devi essere autenticato per eliminare una sessione.');
      return;
    }

    setSessionToDelete(sessionId);
  };

  const handleConfirmDelete = async () => {
    if (!sessionToDelete || !user) return;

    // UI ottimistica
    const prev = sessions;
    setDeletingId(sessionToDelete);
    setSessions(s => s.filter(x => x.id !== sessionToDelete));
    setSessionToDelete(null);

    try {
      await deleteSession(sessionToDelete, user);
      console.log('[UI] deleteSession OK for', sessionToDelete);
    } catch (error) {
      console.error('[UI] Errore nell\'eliminazione della sessione:', error);
      // rollback UI
      setSessions(prev);
      alert('Impossibile eliminare la sessione: ' + translateSupabaseError((error as Error).message));
    } finally {
      setDeletingId(null);
    }
  };

  const handleCancelDelete = () => {
    setSessionToDelete(null);
  };

  const handleLoad = (session: StudySession) => {
    console.log('[UI] handleLoad CALLED', session.id);
    onLoadSession(session);
  };

  const handleEditTitle = (session: StudySession) => {
    setEditingSession(session.id);
    setNewTitle(session.title);
  };

  const handleSaveTitle = async (sessionId: string) => {
    if (!user || !newTitle.trim()) return;
    
    try {
      const session = sessions.find(s => s.id === sessionId);
      if (!session) return;
      
      const updatedSession = {
        ...session,
        title: newTitle.trim()
      };
      
      await saveSession(user, updatedSession);
      
      // Aggiorna la lista locale
      setSessions(prev => prev.map(s => 
        s.id === sessionId ? { ...s, title: newTitle.trim() } : s
      ));
      
      setEditingSession(null);
      setNewTitle('');
    } catch (error) {
      console.error('Errore nell\'aggiornamento del titolo:', error);
      alert('Impossibile aggiornare il titolo della sessione.');
    }
  };

  const handleCancelEdit = () => {
    setEditingSession(null);
    setNewTitle('');
  };

  const handleShareSession = async (session: StudySession) => {
    if (!user) return;
    
    try {
      // Imposta la sessione come pubblica
      const updatedSession = {
        ...session,
        is_public: true
      };
      
      await saveSession(user, updatedSession);
      
      const shareUrl = `${window.location.origin}${window.location.pathname}?session=${session.id}`;
      const shareText = `🎓✨ Ehi! Ho appena creato "${session.title}" su AiTino e penso che potrebbe aiutarti tantissimo! 📚\n\n🚀 Con AiTino puoi studiare più velocemente grazie a:\n• Riassunti automatici intelligenti\n• Quiz personalizzati\n• Flashcard interattive\n• Mappe mentali\n\n💡 Clicca qui e scopri come rendere lo studio più facile e divertente: ${shareUrl}\n\n#AiTino #StudioSmart #Apprendimento`;
      
      if (navigator.share) {
        await navigator.share({
          title: `${session.title} - AiTino`,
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

  // === DIAGNOSTICA: logger generico di click a livello contenitore ===
  const onContainerClickCapture = (e: React.MouseEvent) => {
    console.log('[CAPTURE] container click', { target: (e.target as HTMLElement).tagName });
  };
  const onContainerClick = (e: React.MouseEvent) => {
    console.log('[BUBBLE] container click', { target: (e.target as HTMLElement).tagName });
  };

  if (isLoading) {
    return <Loader message="Carico la tua libreria..." />;
  }

  if (!user) {
    return (
      <div className="animate-fade-in p-4 h-full flex flex-col">
        <div className="flex items-center mb-6">
          <button
            type="button"
            onClick={onClose}
            className="p-2 mr-2 rounded-full hover:bg-slate-100 transition-colors"
          >
            <ChevronLeftIcon className="w-6 h-6 text-slate-600" />
          </button>
          <h2 className="text-3xl font-extrabold text-slate-800">La mia Libreria</h2>
        </div>
        <div className="flex-grow flex flex-col items-center justify-center text-center py-16 px-6 bg-slate-50 rounded-lg">
          <BookOpenIcon className="w-16 h-16 mx-auto text-slate-400 mb-4" />
          <h3 className="text-xl font-bold text-slate-700">Accesso richiesto</h3>
          <p className="text-slate-500 mt-2 mb-6">
            Accedi per visualizzare le tue sessioni di studio salvate.
          </p>
          <button
            type="button"
            onClick={onLoginRequest}
            className="px-6 py-3 bg-teal-500 text-white font-semibold rounded-full hover:bg-teal-600 transition-all transform hover:scale-105 shadow-lg shadow-teal-500/30"
          >
            Accedi o Registrati
          </button>
        </div>
      </div>
    );
  }

  return (
    <div
      className="animate-fade-in p-4 h-full flex flex-col"
      onClick={onContainerClick}
      onClickCapture={onContainerClickCapture}
    >
      <div className="flex items-center mb-6">
        <button
          type="button"
          onClick={onClose}
          className="p-2 mr-2 rounded-full hover:bg-slate-100 transition-colors"
        >
          <ChevronLeftIcon className="w-6 h-6 text-slate-600" />
        </button>
        <h2 className="text-3xl font-extrabold text-slate-800">La mia Libreria</h2>
      </div>

      {sessions.length === 0 ? (
        <div className="flex-grow flex flex-col items-center justify-center text-center py-16 px-6 bg-slate-50 rounded-lg">
          <BookOpenIcon className="w-16 h-16 mx-auto text-slate-400 mb-4" />
          <h3 className="text-xl font-bold text-slate-700">La tua libreria è vuota</h3>
          <p className="text-slate-500 mt-2">
            Inizia una nuova sessione di studio e salvala per trovarla qui!
          </p>
        </div>
      ) : (
        <div className="space-y-4 overflow-y-auto">
          {sessions.map(session => {
            console.log('[RENDER ROW]', session.id);
            return (
              <div
                key={session.id}
                className="relative bg-white p-4 rounded-lg shadow-md hover:shadow-lg transition-shadow"
                onClickCapture={() => console.log('[CAPTURE] row', session.id)}
                onClick={() => console.log('[BUBBLE] row', session.id)}
              >
                {/* Prima riga: Titolo */}
                <div className="mb-3">
                  {editingSession === session.id ? (
                    <div className="space-y-2">
                      <input
                        type="text"
                        value={newTitle}
                        onChange={(e) => setNewTitle(e.target.value)}
                        className="font-bold text-lg text-slate-800 bg-white border border-slate-300 rounded px-2 py-1 w-full"
                        onKeyDown={(e) => {
                          if (e.key === 'Enter') {
                            handleSaveTitle(session.id);
                          } else if (e.key === 'Escape') {
                            handleCancelEdit();
                          }
                        }}
                        autoFocus
                      />
                      <div className="flex gap-2">
                        <button
                          onClick={() => handleSaveTitle(session.id)}
                          className="px-3 py-1 text-sm bg-green-500 text-white rounded hover:bg-green-600 shrink-0"
                        >
                          Salva
                        </button>
                        <button
                          onClick={handleCancelEdit}
                          className="px-3 py-1 text-sm bg-gray-500 text-white rounded hover:bg-gray-600 shrink-0"
                        >
                          Annulla
                        </button>
                      </div>
                    </div>
                  ) : (
                    <h4 className="font-bold text-lg text-slate-800 break-words">{session.title}</h4>
                  )}
                </div>
                
                {/* Seconda riga: Bottoni azione */}
                <div className="flex items-center gap-2 mb-3 flex-wrap">
                  <button
                    type="button"
                    onClick={() => handleLoad(session)}
                    className="px-4 py-2 text-sm font-semibold bg-teal-500 text-white rounded-md hover:bg-teal-600 transition shrink-0"
                    onClickCapture={() => console.log('[CAPTURE] open btn', session.id)}
                  >
                    Apri
                  </button>
                  <button
                    type="button"
                    onClick={(e) => {
                      e.stopPropagation();
                      handleEditTitle(session);
                    }}
                    className="p-2 text-slate-500 hover:text-blue-600 hover:bg-blue-50 rounded-full transition shrink-0"
                    aria-label="Modifica titolo"
                    title="Modifica titolo"
                  >
                    <EditIcon className="w-5 h-5" />
                  </button>
                  <button
                    type="button"
                    onClick={(e) => {
                      e.stopPropagation();
                      handleShareSession(session);
                    }}
                    className="p-2 text-slate-500 hover:text-green-600 hover:bg-green-50 rounded-full transition shrink-0"
                    aria-label="Condividi sessione"
                    title="Condividi sessione"
                  >
                    <ShareIcon className="w-5 h-5" />
                  </button>
                  <button
                    type="button"
                    onClick={(e) => { 
                      console.log('[UI] delete button CLICK target=', (e.target as HTMLElement).tagName);
                      e.stopPropagation();
                      handleDeleteClick(session.id); 
                    }}
                    onKeyDown={(e) => {
                      if (e.key === 'Enter' || e.key === ' ') {
                        e.preventDefault();
                        e.stopPropagation();
                        handleDeleteClick(session.id);
                      }
                    }}
                    disabled={deletingId === session.id}
                    className="p-2 text-slate-500 hover:text-red-600 hover:bg-red-50 rounded-full transition disabled:opacity-50 pointer-events-auto relative z-20 shrink-0"
                    aria-label="Elimina sessione"
                    title={deletingId === session.id ? 'Eliminazione in corso…' : 'Elimina sessione'}
                    onClickCapture={() => console.log('[CAPTURE] delete btn', session.id)}
                  >
                    <Trash2Icon className="w-5 h-5" />
                  </button>
                </div>
                
                {/* Terza riga: Informazioni */}
                <div className="text-sm text-slate-500">
                  <p className="break-words">
                    Salvata il: {new Date(session.created_at).toLocaleString()}
                  </p>
                  <p className="mt-1">
                    {session.pages.length} {session.pages.length === 1 ? 'pagina' : 'pagine'}
                  </p>
                </div>
              </div>
            );
          })}
        </div>
      )}
      
      <ConfirmationModal
         isOpen={sessionToDelete !== null}
         title="Elimina sessione"
         message="Sei sicuro di voler eliminare questa sessione? L'azione è irreversibile e cancellerà anche le immagini associate."
         onConfirm={handleConfirmDelete}
         onCancel={handleCancelDelete}
         confirmText="Elimina"
         cancelText="Annulla"
         confirmButtonClass="bg-red-500 hover:bg-red-600"
       />
    </div>
  );
};


