import { createClient } from '@supabase/supabase-js';

// Utilizzo delle variabili d'ambiente per sicurezza.
// Nota: i nomi con prefisso AITINO evitano di riusare per errore le vecchie credenziali.
const supabaseUrl = import.meta.env.VITE_AITINO_SUPABASE_URL;
const supabaseAnonKey = import.meta.env.VITE_AITINO_SUPABASE_ANON_KEY;

export const supabase = supabaseUrl && supabaseAnonKey
    ? createClient(supabaseUrl, supabaseAnonKey)
    : null;

if (!supabase) {
    console.warn("Le credenziali di Supabase non sono impostate correttamente. Le funzionalità di Supabase non funzioneranno.");
}
