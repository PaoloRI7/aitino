// utils/errorTranslations.ts

/**
 * Traduce i messaggi di errore di Supabase in italiano
 */
export const translateSupabaseError = (errorMessage: string): string => {
  // Normalizza il messaggio per il confronto
  const normalizedMessage = errorMessage.toLowerCase();
  
  // Errori di autenticazione comuni
  if (normalizedMessage.includes('invalid login credentials')) {
    return 'Email o password non corretti. Controlla le tue credenziali e riprova.';
  }
  
  if (normalizedMessage.includes('email not confirmed')) {
    return 'Email non confermata. Controlla la tua casella di posta e clicca sul link di conferma.';
  }
  
  if (normalizedMessage.includes('user not found')) {
    return 'Utente non trovato. Verifica che l\'email sia corretta o registrati.';
  }
  
  if (normalizedMessage.includes('email already registered') || normalizedMessage.includes('user already registered')) {
    return 'Questa email è già registrata. Prova ad accedere o usa un\'altra email.';
  }
  
  if (normalizedMessage.includes('password should be at least')) {
    return 'La password deve essere di almeno 6 caratteri.';
  }
  
  if (normalizedMessage.includes('invalid email')) {
    return 'Formato email non valido. Inserisci un indirizzo email corretto.';
  }
  
  if (normalizedMessage.includes('signup is disabled')) {
    return 'La registrazione è temporaneamente disabilitata. Riprova più tardi.';
  }
  
  if (normalizedMessage.includes('email rate limit exceeded')) {
    return 'Troppi tentativi di invio email. Attendi qualche minuto prima di riprovare.';
  }
  
  if (normalizedMessage.includes('too many requests')) {
    return 'Troppi tentativi. Attendi qualche minuto prima di riprovare.';
  }
  
  if (normalizedMessage.includes('network error') || normalizedMessage.includes('fetch')) {
    return 'Errore di connessione. Controlla la tua connessione internet e riprova.';
  }
  
  if (normalizedMessage.includes('session not found') || normalizedMessage.includes('jwt')) {
    return 'Sessione scaduta. Effettua nuovamente l\'accesso.';
  }
  
  if (normalizedMessage.includes('unauthorized')) {
    return 'Non autorizzato. Effettua l\'accesso per continuare.';
  }
  
  if (normalizedMessage.includes('forbidden')) {
    return 'Accesso negato. Non hai i permessi necessari per questa operazione.';
  }
  
  if (normalizedMessage.includes('server error') || normalizedMessage.includes('internal error')) {
    return 'Errore del server. Riprova tra qualche minuto.';
  }
  
  if (normalizedMessage.includes('timeout')) {
    return 'Operazione scaduta. Controlla la connessione e riprova.';
  }
  
  // Errori di database/storage
  if (normalizedMessage.includes('row level security')) {
    return 'Errore di sicurezza. Non hai i permessi per accedere a questi dati.';
  }
  
  if (normalizedMessage.includes('foreign key')) {
    return 'Errore di integrità dei dati. Alcuni dati collegati non sono validi.';
  }
  
  if (normalizedMessage.includes('unique constraint')) {
    return 'Questo dato esiste già nel sistema.';
  }
  
  if (normalizedMessage.includes('not null')) {
    return 'Alcuni campi obbligatori sono mancanti.';
  }
  
  // Se non troviamo una traduzione specifica, restituiamo un messaggio generico
  return `Si è verificato un errore: ${errorMessage}`;
};

/**
 * Traduce gli errori di Supabase Auth specificamente
 */
export const translateAuthError = (error: { message: string; name?: string }): string => {
  return translateSupabaseError(error.message);
};