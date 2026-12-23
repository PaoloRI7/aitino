import { supabase } from './supabaseClient';

export interface UserProfile {
  id: string;
  user_id: string;
  stars: number;
  created_at: string;
  updated_at: string;
}

/**
 * Ottiene il profilo dell'utente corrente con il numero di stelle
 */
export async function getUserProfile(): Promise<UserProfile | null> {
  if (!supabase) return null;
  try {
    const { data: { user } } = await supabase.auth.getUser();
    
    if (!user) {
      return null;
    }

    const { data, error } = await supabase
      .from('user_profiles')
      .select('*')
      .eq('user_id', user.id)
      .single();

    if (error) {
      console.error('Errore nel recupero del profilo utente:', error);
      return null;
    }

    return data;
  } catch (error) {
    console.error('Errore nel recupero del profilo utente:', error);
    return null;
  }
}

/**
 * Ottiene solo il numero di stelle dell'utente corrente
 */
export async function getUserStars(): Promise<number> {
  const profile = await getUserProfile();
  return profile?.stars || 0;
}

/**
 * Incrementa le stelle dell'utente di un determinato numero
 */
export async function incrementUserStars(amount: number = 1): Promise<boolean> {
  if (!supabase) return false;
  try {
    const { data: { user } } = await supabase.auth.getUser();
    
    if (!user) {
      console.error('Utente non autenticato');
      return false;
    }

    // Usa una funzione RPC per incrementare atomicamente le stelle
    const { error } = await supabase.rpc('increment_user_stars', {
      p_user_id: user.id,
      increment_amount: amount
    });

    if (error) {
      console.error('Errore nell\'incremento delle stelle:', error);
      return false;
    }

    return true;
  } catch (error) {
    console.error('Errore nell\'incremento delle stelle:', error);
    return false;
  }
}

/**
 * Crea o aggiorna il profilo utente (chiamato automaticamente dal trigger)
 */
export async function ensureUserProfile(): Promise<UserProfile | null> {
  if (!supabase) return null;
  try {
    const { data: { user } } = await supabase.auth.getUser();
    
    if (!user) {
      return null;
    }

    // Prova a ottenere il profilo esistente
    let profile = await getUserProfile();
    
    // Se non esiste, crealo
    if (!profile) {
      const { data, error } = await supabase
        .from('user_profiles')
        .insert({
          user_id: user.id,
          stars: 0
        })
        .select()
        .single();

      if (error) {
        console.error('Errore nella creazione del profilo utente:', error);
        return null;
      }

      profile = data;
    }

    return profile;
  } catch (error) {
    console.error('Errore nell\'assicurazione del profilo utente:', error);
    return null;
  }
}

/**
 * Hook personalizzato per gestire le stelle dell'utente
 */
export function useUserStars() {
  const [stars, setStars] = React.useState<number>(0);
  const [loading, setLoading] = React.useState<boolean>(true);

  const refreshStars = async () => {
    setLoading(true);
    const userStars = await getUserStars();
    setStars(userStars);
    setLoading(false);
  };

  const addStars = async (amount: number = 1) => {
    const success = await incrementUserStars(amount);
    if (success) {
      await refreshStars();
    }
    return success;
  };

  React.useEffect(() => {
    refreshStars();
  }, []);

  return {
    stars,
    loading,
    refreshStars,
    addStars
  };
}

// Importa React per l'hook
import React from 'react';