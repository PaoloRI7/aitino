// services/storageService.ts
import { supabase } from './supabaseClient';
import type { StudySession, ProcessedPage } from '../types';
import type { User } from '@supabase/supabase-js';

// === Utils ===================================================================

const supabaseNotConfiguredError = () =>
  new Error("Supabase non è configurato. Controlla le variabili d'ambiente.");

/** Converte una Data URL in File (per upload su Storage) */
const dataURLtoFile = (dataurl: string, filename: string): File => {
  const arr = dataurl.split(',');
  if (arr.length < 2) throw new Error('Invalid data URL');

  const mimeMatch = arr[0].match(/:(.*?);/);
  if (!mimeMatch) throw new Error('Could not find MIME type in data URL');

  const mime = mimeMatch[1];
  const bstr = atob(arr[1]);
  let n = bstr.length;
  const u8arr = new Uint8Array(n);
  while (n--) u8arr[n] = bstr.charCodeAt(n);

  return new File([u8arr], filename, { type: mime });
};

/** Restituisce il path relativo al bucket "pages" come "<userId>/<filename>" */
const toBucketPath = (publicUrl: string, userId: string): string => {
  const pathname = new URL(publicUrl).pathname;
  // L'URL pubblico ha il formato: /storage/v1/object/public/pages/<userId>/<filename>
  // Dobbiamo estrarre solo la parte <userId>/<filename>
  const pathParts = pathname.split('/');
  const pagesIndex = pathParts.indexOf('pages');
  
  if (pagesIndex === -1 || pagesIndex + 2 >= pathParts.length) {
    throw new Error(`Formato URL non valido: ${publicUrl}`);
  }
  
  const userIdFromPath = pathParts[pagesIndex + 1];
  const filename = decodeURIComponent(pathParts[pagesIndex + 2]);
  const bucketPath = `${userIdFromPath}/${filename}`;
  
  console.log('🔍 toBucketPath DEBUG:', { publicUrl, userId, pathname, pathParts, pagesIndex, userIdFromPath, filename, bucketPath });
  return bucketPath;
};

// === Storage: upload immagine pagina ========================================

export const uploadPageImage = async (user: User, page: ProcessedPage): Promise<string> => {
  if (!supabase) throw supabaseNotConfiguredError();

  const file = dataURLtoFile(page.processedUrl, `${page.id}.jpg`);
  const filePath = `${user.id}/${Date.now()}_${page.id}.jpg`; // pages/<userId>/<filename>

  const { error } = await supabase.storage.from('pages').upload(filePath, file);
  if (error) {
    console.error("Errore durante il caricamento dell'immagine:", error);
    throw error;
  }

  const { data } = supabase.storage.from('pages').getPublicUrl(filePath);
  return data.publicUrl;
};

// === Sessioni: create / update ==============================================

export const saveSession = async (
  user: User,
  session: Omit<StudySession, 'id' | 'user_id' | 'created_at' | 'pages'> & {
    id?: string;
    pages: ProcessedPage[];
  }
): Promise<StudySession> => {
  if (!supabase) throw supabaseNotConfiguredError();

  // Persistiamo solo l'URL pubblico delle pagine
  const pagesToSave = session.pages.map((p) => ({ publicUrl: p.publicUrl! }));

  if (session.id) {
    // UPDATE (RLS: auth.uid() = user_id)
    const { data, error } = await supabase
      .from('study_sessions')
      .update({
        title: session.title,
        content: session.content,
        pages: pagesToSave,
        is_public: session.is_public || false,
      })
      .eq('id', session.id)
      .eq('user_id', user.id)
      .select()
      .single();

    if (error) {
      console.error("Errore durante l'aggiornamento della sessione:", error);
      throw error;
    }
    return data as unknown as StudySession;
  } else {
    // INSERT
    const { data, error } = await supabase
      .from('study_sessions')
      .insert({
        title: session.title,
        content: session.content,
        pages: pagesToSave,
        user_id: user.id,
        is_public: session.is_public || false,
      })
      .select()
      .single();

    if (error) {
      console.error("Errore durante il salvataggio della sessione:", error);
      throw error;
    }
    return data as unknown as StudySession;
  }
};

// === Sessioni: list ==========================================================

export const getSessions = async (user: User): Promise<StudySession[]> => {
  if (!supabase) throw supabaseNotConfiguredError();

  const { data, error } = await supabase
    .from('study_sessions')
    .select('*')
    .eq('user_id', user.id)
    .order('created_at', { ascending: false });

  if (error) {
    console.error('Errore nel recuperare le sessioni:', error);
    throw error;
  }

  return data as unknown as StudySession[];
};

// === Sessioni: get single session by ID ====================================

export const getSessionById = async (sessionId: string): Promise<StudySession | null> => {
  if (!supabase) throw supabaseNotConfiguredError();

  const { data, error } = await supabase
    .from('study_sessions')
    .select('*')
    .eq('id', sessionId)
    .single();

  if (error) {
    if (error.code === 'PGRST116') {
      // Session not found
      return null;
    }
    console.error('Errore nel recuperare la sessione:', error);
    throw error;
  }

  return data as unknown as StudySession;
};

// === Sessioni: delete + cleanup Storage =====================================

/**
 * Elimina una sessione dell'utente e rimuove le immagini dallo Storage.
 * - RLS: tutte le query usano .eq('user_id', user.id)
 * - Storage: i path sono "pages/<userId>/<filename>" → passiamo a .remove() "<userId>/<filename>"
 */
export const deleteSession = async (sessionId: string, user: User): Promise<void> => {
  if (!supabase) throw supabaseNotConfiguredError();
  if (!user?.id) throw new Error('Utente non autenticato');

  console.log('deleteSession chiamata con:', { sessionId, userId: user.id });

  // 1) Recupera la riga con le pagine (rispetta RLS)
  const { data: row, error: fetchErr } = await supabase
    .from('study_sessions')
    .select('pages, user_id')
    .eq('id', sessionId)
    .eq('user_id', user.id)
    .single();

  if (fetchErr) {
    console.error('Errore nel recupero sessione per eliminazione:', fetchErr);
    throw fetchErr;
  }
  if (!row) throw new Error('Sessione non trovata oppure non autorizzata.');

  // 2) Elimina la sessione dal DB (RLS coerente)
  const { error: delErr } = await supabase
    .from('study_sessions')
    .delete()
    .eq('id', sessionId)
    .eq('user_id', user.id);

  if (delErr) {
    console.error("Errore nell'eliminazione della sessione dal database:", delErr);
    throw delErr;
  }

  // 3) Elimina le immagini dallo Storage (se presenti)
  const pages = Array.isArray(row.pages) ? (row.pages as { publicUrl: string }[]) : [];
  console.log('🔍 PAGES DEBUG:', pages);
  
  if (pages.length > 0) {
    const filePaths = pages.map((p) => toBucketPath(p.publicUrl, user.id)); // "<userId>/<filename>"
    console.log('🔍 FILE PATHS TO DELETE:', filePaths);

    const { data: removeData, error: storageErr } = await supabase.storage.from('pages').remove(filePaths);
    console.log('🔍 STORAGE REMOVE RESULT:', { data: removeData, error: storageErr });
    
    if (storageErr) {
      // Non blocchiamo: la sessione è già eliminata dal DB
      console.error("❌ Errore nell'eliminazione delle immagini associate:", storageErr);
    } else {
      console.log('✅ Comando di eliminazione eseguito senza errori');
    }
  } else {
    console.log('ℹ️ Nessuna immagine da eliminare per questa sessione');
  }
};
