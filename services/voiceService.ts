/**
 * Voice Service per la sintesi vocale tramite API esterna con fallback al browser
 */

interface VoiceRequest {
  text: string;
  format: 'mp3';
}

/**
 * Verifica se il browser supporta la Web Speech API
 */
function isSpeechSynthesisSupported(): boolean {
  return 'speechSynthesis' in window && 'SpeechSynthesisUtterance' in window;
}

/**
 * Converte testo in audio usando la Web Speech API del browser
 * Usa direttamente speechSynthesis senza registrazione per semplicità
 */
function synthesizeWithBrowser(text: string): Promise<Blob> {
  return new Promise((resolve, reject) => {
    if (!isSpeechSynthesisSupported()) {
      reject(new Error('Speech synthesis not supported in this browser'));
      return;
    }

    // Usa direttamente speechSynthesis per riprodurre l'audio
    const utterance = new SpeechSynthesisUtterance(text);
    utterance.lang = 'it-IT';
    utterance.rate = 0.9;
    utterance.pitch = 1;
    utterance.volume = 1;

    utterance.onend = () => {
      // Crea un blob placeholder per mantenere la compatibilità con l'interfaccia
      // In realtà l'audio viene riprodotto direttamente dal browser
      resolve(new Blob(['browser-speech'], { type: 'text/plain' }));
    };

    utterance.onerror = (event) => {
      reject(new Error(`Speech synthesis error: ${event.error}`));
    };

    // Avvia la sintesi vocale
    speechSynthesis.speak(utterance);
  });
}

/**
 * Riproduce direttamente il testo usando la Web Speech API del browser
 * Questa funzione è più semplice e non richiede blob
 */
function playTextWithBrowser(text: string): Promise<void> {
  return new Promise((resolve, reject) => {
    if (!isSpeechSynthesisSupported()) {
      reject(new Error('Speech synthesis not supported in this browser'));
      return;
    }

    // Ferma eventuali sintesi in corso
    speechSynthesis.cancel();

    const utterance = new SpeechSynthesisUtterance(text);
    utterance.lang = 'it-IT';
    utterance.rate = 0.9;
    utterance.pitch = 1;
    utterance.volume = 1;

    utterance.onend = () => {
      resolve();
    };

    utterance.onerror = (event) => {
      reject(new Error(`Speech synthesis error: ${event.error}`));
    };

    // Avvia la sintesi vocale
    speechSynthesis.speak(utterance);
  });
}

class VoiceService {
  private readonly apiUrl = '/api/voice'; // Usa il proxy Vite
  private audioCache = new Map<string, string>(); // Cache per gli URL audio pre-generati
  private apiUnavailable = false; // Flag per tracciare se l'API esterna è non disponibile

  constructor() {
    // Le credenziali sono ora gestite dal proxy Vite
  }

  /**
   * Verifica se il servizio è configurato correttamente
   */
  isConfigured(): boolean {
    return true; // Il proxy gestisce la configurazione
  }

  /**
   * Verifica se l'API esterna è disponibile
   */
  isApiAvailable(): boolean {
    return !this.apiUnavailable;
  }

  /**
   * Genera audio da testo utilizzando l'API esterna con fallback al browser
   * @param text Il testo da convertire in audio
   * @returns Promise<Blob | null> L'audio in formato MP3/WAV o null se non disponibile
   */
  async synthesizeText(text: string): Promise<Blob | null> {

    if (!text || text.trim().length === 0) {
      throw new Error('Text cannot be empty');
    }

    // Se l'API è già nota come non disponibile, usa direttamente il browser
    if (this.apiUnavailable) {
      console.log('[VoiceService] API esterna non disponibile, utilizzo diretto del browser');
      return await this.synthesizeWithBrowserFallback(text.trim());
    }

    // Prima prova con l'API esterna
    try {
      const requestBody: VoiceRequest = {
        text: text.trim(),
        format: 'mp3'
      };

      const response = await fetch(this.apiUrl, {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json'
          // L'autenticazione è gestita dal proxy
        },
        body: JSON.stringify(requestBody),
        // Evita popup di autenticazione del browser
        credentials: 'omit'
      });

      if (!response.ok) {
        // Se l'API non è disponibile (405, 404, etc.), usa il fallback al browser
        if (response.status === 405 || response.status === 404 || response.status === 502) {
          console.warn(`[VoiceService] API vocale non disponibile (${response.status}). Utilizzo sintesi vocale del browser.`);
          this.apiUnavailable = true; // Marca l'API come non disponibile
          return await this.synthesizeWithBrowserFallback(text.trim());
        }
        
        const errorText = await response.text();
        throw new Error(`Voice API error (${response.status}): ${errorText}`);
      }

      // Verifica che la risposta sia effettivamente un audio
      const contentType = response.headers.get('content-type');
      if (!contentType?.includes('audio')) {
        console.warn('Response content-type is not audio:', contentType);
      }

      const audioBlob = await response.blob();
      
      if (audioBlob.size === 0) {
        throw new Error('Received empty audio response');
      }

      console.log('[VoiceService] Audio generato con successo tramite API esterna');
      return audioBlob;
    } catch (error) {
      // Se è un errore di rete o di configurazione, usa il fallback al browser
      if (error instanceof TypeError || error.message.includes('Failed to fetch')) {
        console.warn('[VoiceService] Errore di rete. Utilizzo sintesi vocale del browser.');
        this.apiUnavailable = true; // Marca l'API come non disponibile
        return await this.synthesizeWithBrowserFallback(text.trim());
      }
      
      console.error('Error synthesizing text to speech:', error);
      // Anche per altri errori, prova il fallback
      console.warn('[VoiceService] Errore API esterna. Tentativo con sintesi vocale del browser.');
      return await this.synthesizeWithBrowserFallback(text.trim());
    }
  }

  /**
   * Fallback alla sintesi vocale del browser
   * @param text Il testo da convertire
   * @returns Promise<Blob | null> L'audio generato o null se non supportato
   */
  private async synthesizeWithBrowserFallback(text: string): Promise<Blob | null> {
    try {
      if (!isSpeechSynthesisSupported()) {
        console.warn('[VoiceService] Sintesi vocale non supportata dal browser');
        return null;
      }

      console.log('[VoiceService] Generazione audio con sintesi vocale del browser...');
      const audioBlob = await synthesizeWithBrowser(text);
      console.log('[VoiceService] Audio generato con successo tramite browser');
      return audioBlob;
    } catch (error) {
      console.error('[VoiceService] Errore nella sintesi vocale del browser:', error);
      return null;
    }
  }

  /**
   * Genera un URL oggetto per riprodurre l'audio
   * @param text Il testo da convertire in audio
   * @returns Promise<string | null> URL dell'audio generato o null se non disponibile
   */
  async generateAudioUrl(text: string): Promise<string | null> {
    const cleanText = text.replace(/\*\*/g, '').replace(/\*/g, '').trim();
    const cacheKey = this.getCacheKey(cleanText);
    
    // Controlla se l'audio è già in cache
    if (this.audioCache.has(cacheKey)) {
      console.log('[VoiceService] Audio trovato in cache');
      return this.audioCache.get(cacheKey)!;
    }
    
    console.log('[VoiceService] Generazione nuovo audio...');
    const audioBlob = await this.synthesizeText(cleanText);
    
    // Se l'API non è disponibile, restituisci null
    if (!audioBlob) {
      console.log('[VoiceService] Nessun audio disponibile');
      return null;
    }
    
    // Se è stato usato il fallback del browser, restituisci un URL speciale
    if (audioBlob.type === 'text/plain') {
      const audioUrl = 'browser-speech:' + cleanText;
      this.audioCache.set(cacheKey, audioUrl);
      return audioUrl;
    }
    
    // Altrimenti crea un URL oggetto normale per l'audio dell'API esterna
    const audioUrl = URL.createObjectURL(audioBlob);
    
    // Salva in cache
    this.audioCache.set(cacheKey, audioUrl);
    
    return audioUrl;
  }

  /**
   * Controlla se l'audio per il testo è già disponibile in cache
   * @param text Il testo da controllare
   * @returns boolean True se l'audio è in cache
   */
  isAudioCached(text: string): boolean {
    const cleanText = text.replace(/\*\*/g, '').replace(/\*/g, '').trim();
    const cacheKey = this.getCacheKey(cleanText);
    return this.audioCache.has(cacheKey);
  }

  /**
   * Genera una chiave di cache per il testo
   * @param text Il testo pulito
   * @returns string La chiave di cache
   */
  private getCacheKey(text: string): string {
    // Usa i primi 100 caratteri come chiave per evitare chiavi troppo lunghe
    return text.substring(0, 100);
  }

  /**
   * Pulisce un URL oggetto precedentemente creato
   * @param url L'URL da pulire
   */
  revokeAudioUrl(url: string): void {
    URL.revokeObjectURL(url);
  }

  /**
   * Riproduce direttamente l'audio generato dal testo con fallback al browser
   * @param text Il testo da convertire e riprodurre
   * @returns Promise<HTMLAudioElement | null> L'elemento audio creato o null se usa il browser
   */
  async playText(text: string): Promise<HTMLAudioElement | null> {
    const audioUrl = await this.generateAudioUrl(text);
    
    // Se l'API esterna ha generato l'audio, usalo
    if (audioUrl && !audioUrl.includes('browser-speech')) {
      const audio = new Audio(audioUrl);
      
      // Pulisce l'URL quando l'audio finisce o viene interrotto
      const cleanup = () => {
        this.revokeAudioUrl(audioUrl);
      };
      
      audio.addEventListener('ended', cleanup, { once: true });
      audio.addEventListener('error', cleanup, { once: true });
      
      await audio.play();
      return audio;
    }
    
    // Se l'API non è disponibile o ha usato il browser, usa direttamente la sintesi del browser
    console.log('[VoiceService] Utilizzo sintesi vocale diretta del browser');
    await this.playTextWithBrowser(text);
    return null; // Restituisce null perché non c'è un HTMLAudioElement
  }

  /**
   * Riproduce il testo direttamente usando la Web Speech API del browser
   * @param text Il testo da riprodurre
   * @returns Promise<void>
   */
  private async playTextWithBrowser(text: string): Promise<void> {
    try {
      await playTextWithBrowser(text.replace(/\*\*/g, '').replace(/\*/g, '').trim());
    } catch (error) {
      console.error('[VoiceService] Errore nella riproduzione con browser:', error);
      throw error;
    }
  }
}

// Esporta un'istanza singleton del servizio
export const voiceService = new VoiceService();
export default voiceService;

// Esporta anche la funzione generateAudioUrl per comodità
export const generateAudioUrl = (text: string) => voiceService.generateAudioUrl(text);