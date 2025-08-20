import { createClient, type SupabaseClient } from '@supabase/supabase-js';
import type { Database } from '../types';

// Utilizzo delle variabili d'ambiente per sicurezza
const supabaseUrl = import.meta.env.VITE_SUPABASE_URL;
const supabaseAnonKey = import.meta.env.VITE_SUPABASE_ANON_KEY;

export const supabase: SupabaseClient<Database> | null = (supabaseUrl && supabaseAnonKey)
    ? createClient<Database>(supabaseUrl, supabaseAnonKey)
    : null;

if (!supabase) {
    console.warn("Le credenziali di Supabase non sono impostate correttamente. Le funzionalità di Supabase non funzioneranno.");
}