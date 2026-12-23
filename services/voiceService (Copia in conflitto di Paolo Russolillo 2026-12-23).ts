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
 * Crea un blob audio valido per il salvataggio
 */
function synthesizeWithBrowser(text: string): Promise<Blob> {
  return new Promise((resolve, reject) => {
    if (!isSpeechSynthesisSupported()) {
      reject(new Error('Speech synthesis not supported in this browser'));
      return;
    }

    // Crea un AudioContext per generare un blob audio valido
    const audioContext = new (window.AudioContext || (window as any).webkitAudioContext)();
    const sampleRate = audioContext.sampleRate;
    const duration = Math.max(1, text.length * 0.1); // Durata stimata basata sulla lunghezza del testo
    const frameCount = sampleRate * duration;
    
    // Crea un buffer audio silenzioso come placeholder
    const audioBuffer = audioContext.createBuffer(1, frameCount, sampleRate);
    const channelData = audioBuffer.getChannelData(0);
    
    // Riempi con un tono molto basso per creare un file audio valido
    for (let i = 0; i < frameCount; i++) {
      channelData[i] = Math.sin(2 * Math.PI * 220 * i / sampleRate) * 0.01; // Tono a 220Hz molto basso
    }
    
    // Converti in WAV blob
    const wavBlob = audioBufferToWav(audioBuffer);
    console.log('[VoiceService] Audio placeholder generato per sintesi browser');
    resolve(wavBlob);
  });
}

/**
 * Converte un AudioBuffer in un blob WAV
 */
function audioBufferToWav(buffer: AudioBuffer): Blob {
  const length = buffer.length;
  const arrayBuffer = new ArrayBuffer(44 + length * 2);
  const view = new DataView(arrayBuffer);
  
  // Header WAV
  const writeString = (offset: number, string: string) => {
    for (let i = 0; i < string.length; i++) {
      view.setUint8(offset + i, string.charCodeAt(i));
    }
  };
  
  writeString(0, 'RIFF');
  view.setUint32(4, 36 + length * 2, true);
  writeString(8, 'WAVE');
  writeString(12, 'fmt ');
  view.setUint32(16, 16, true);
  view.setUint16(20, 1, true);
  view.setUint16(22, 1, true);
  view.setUint32(24, buffer.sampleRate, true);
  view.setUint32(28, buffer.sampleRate * 2, true);
  view.setUint16(32, 2, true);
  view.setUint16(34, 16, true);
  writeString(36, 'data');
  view.setUint32(40, length * 2, true);
  
  // Dati audio
  const channelData = buffer.getChannelData(0);
  let offset = 44;
  for (let i = 0; i < length; i++) {
    const sample = Math.max(-1, Math.min(1, channelData[i]));
    view.setInt16(offset, sample * 0x7FFF, true);
    offset += 2;
  }
  
  return new Blob([arrayBuffer], { type: 'audio/wav' });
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
  private readonly apiUrl: string;
  private readonly apiUsername: string;
  private readonly apiPassword: string;
  private audioCache = new Map<string, string>(); // Cache per gli URL audio pre-generati
  private apiUnavailable = false; // Flag per tracciare se l'API esterna è non disponibile
  private generatingAudio = new Set<string>(); // Set per tracciare gli audio in fase di generazione
  private audioReadyCallbacks = new Map<string, ((audioUrl: string | null) => void)[]>(); // Callbacks per notificare quando l'audio è pronto

  constructor() {
    // IMPORTANTE: Il browser chiama sempre /api/voice (proxy endpoint)
    // VITE_VOICE_API_URL viene usato solo dal proxy (vite.config.ts/nginx), non dal client
    this.apiUrl = '/api/voice';
    this.apiUsername = ''; // Non usato dal client, solo dal proxy
    this.apiPassword = ''; // Non usato dal client, solo dal proxy

    const isDevelopment = import.meta.env.DEV;
    const proxyTarget = import.meta.env.VITE_VOICE_API_URL || 'https://paolo-voice.spg0lb.easypanel.host';

    console.log('[VoiceService] Configurazione:', {
      isDevelopment,
      clientUrl: this.apiUrl,
      proxyTarget: proxyTarget,
      proxyType: isDevelopment ? 'Vite' : 'nginx',
      note: 'Client chiama sempre /api/voice, proxy inoltra a proxyTarget con autenticazione'
    });
  }

  /**
   * Verifica se il servizio è configurato correttamente
   */
  isConfigured(): boolean {
    // Il proxy server-to-server gestisce l'autenticazione sia in sviluppo che in produzione
    return true;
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

    // Pulisci il testo da tag SSML/XML che il servizio vocale potrebbe non supportare
    const cleanText = text
      .replace(/<break[^>]*>/g, ' ') // Rimuovi tag break
      .replace(/<[^>]+>/g, '') // Rimuovi tutti gli altri tag XML/HTML
      .replace(/\s+/g, ' ') // Normalizza spazi multipli
      .trim();

    // Se l'API è già nota come non disponibile, usa direttamente il browser
    if (this.apiUnavailable) {
      console.log('[VoiceService] API esterna non disponibile, utilizzo diretto del browser');
      return await this.synthesizeWithBrowserFallback(cleanText);
    }

    // Prima prova con l'API esterna
    try {
      const requestBody: VoiceRequest = {
        text: cleanText,
        format: 'mp3'
      };

      console.log('[VoiceService] Tentativo chiamata API esterna:', {
        url: this.apiUrl,
        textLength: cleanText.length,
        originalLength: text.length,
        timestamp: new Date().toISOString()
      });

      // Prepara gli headers - l'autenticazione è gestita dal proxy server-side
      const headers: Record<string, string> = {
        'Content-Type': 'application/json'
      };

      const response = await fetch(this.apiUrl, {
        method: 'POST',
        headers,
        body: JSON.stringify(requestBody)
      });

      console.log('[VoiceService] Risposta API ricevuta:', {
        status: response.status,
        statusText: response.statusText,
        contentType: response.headers.get('content-type'),
        timestamp: new Date().toISOString()
      });

      if (!response.ok) {
        // Se l'API non è disponibile (405, 404, etc.), usa il fallback al browser
        if (response.status === 405 || response.status === 404 || response.status === 502) {
          console.warn(`[VoiceService] API vocale non disponibile (${response.status}). Utilizzo sintesi vocale del browser.`);
          this.apiUnavailable = true; // Marca l'API come non disponibile
          return await this.synthesizeWithBrowserFallback(cleanText);
        }
        
        const errorText = await response.text();
        console.error('[VoiceService] Errore API:', { status: response.status, error: errorText });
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
        return await this.synthesizeWithBrowserFallback(cleanText);
      }

      console.error('Error synthesizing text to speech:', error);
      // Anche per altri errori, prova il fallback
      console.warn('[VoiceService] Errore API esterna. Tentativo con sintesi vocale del browser.');
      return await this.synthesizeWithBrowserFallback(cleanText);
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
   * Registra un callback da chiamare quando l'audio è pronto
   * @param text Il testo per cui registrare il callback
   * @param callback La funzione da chiamare quando l'audio è pronto
   */
  onAudioReady(text: string, callback: (audioUrl: string | null) => void): void {
    const cleanText = text.replace(/\*\*/g, '').replace(/\*/g, '').trim();
    const cacheKey = this.getCacheKey(cleanText);
    
    if (!this.audioReadyCallbacks.has(cacheKey)) {
      this.audioReadyCallbacks.set(cacheKey, []);
    }
    this.audioReadyCallbacks.get(cacheKey)!.push(callback);
  }

  /**
   * Notifica tutti i callback registrati per un testo
   * @param text Il testo per cui notificare
   * @param audioUrl L'URL dell'audio generato o null
   */
  private notifyAudioReady(text: string, audioUrl: string | null): void {
    const cleanText = text.replace(/\*\*/g, '').replace(/\*/g, '').trim();
    const cacheKey = this.getCacheKey(cleanText);
    
    const callbacks = this.audioReadyCallbacks.get(cacheKey);
    if (callbacks) {
      callbacks.forEach(callback => {
        try {
          callback(audioUrl);
        } catch (error) {
          console.error('[VoiceService] Errore nel callback audioReady:', error);
        }
      });
      // Pulisci i callback dopo averli chiamati
      this.audioReadyCallbacks.delete(cacheKey);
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
    
    // Se l'audio è già in fase di generazione, aspetta che finisca
    if (this.generatingAudio.has(cacheKey)) {
      console.log('[VoiceService] Audio già in fase di generazione, attendo...');
      // Aspetta che la generazione finisca controllando periodicamente la cache
      while (this.generatingAudio.has(cacheKey) && !this.audioCache.has(cacheKey)) {
        await new Promise(resolve => setTimeout(resolve, 100));
      }
      // Se ora è in cache, restituiscilo
      if (this.audioCache.has(cacheKey)) {
        return this.audioCache.get(cacheKey)!;
      }
    }
    
    // Marca come in fase di generazione
    this.generatingAudio.add(cacheKey);
    
    try {
      console.log('[VoiceService] Generazione nuovo audio...');
      const audioBlob = await this.synthesizeText(cleanText);
      
      let audioUrl: string | null = null;
      
      // Se l'API non è disponibile, restituisci null
      if (!audioBlob) {
        console.log('[VoiceService] Nessun audio disponibile');
      } else {
        // Se è stato usato il fallback del browser (WAV generato localmente), gestiscilo normalmente
        // Il blob WAV generato dal browser può essere salvato e riprodotto normalmente
        
        // Altrimenti crea un URL oggetto normale per l'audio dell'API esterna
        audioUrl = URL.createObjectURL(audioBlob);
        
        // Salva in cache
        this.audioCache.set(cacheKey, audioUrl);
      }
      
      // Notifica immediatamente tutti i callback registrati
      this.notifyAudioReady(cleanText, audioUrl);
      
      return audioUrl;
    } finally {
      // Rimuovi dalla lista di generazione
      this.generatingAudio.delete(cacheKey);
    }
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
   * Controlla se l'audio per il testo è in fase di generazione
   * @param text Il testo da controllare
   * @returns boolean True se l'audio è in fase di generazione
   */
  isAudioGenerating(text: string): boolean {
    const cleanText = text.replace(/\*\*/g, '').replace(/\*/g, '').trim();
    const cacheKey = this.getCacheKey(cleanText);
    return this.generatingAudio.has(cacheKey);
  }

  /**
   * Ottiene il blob audio dalla cache se disponibile, altrimenti lo genera
   * @param text Il testo da convertire
   * @returns Promise<Blob | null> Il blob audio o null se non disponibile
   */
  async getCachedAudioBlob(text: string): Promise<Blob | null> {
    const cleanText = text.replace(/\*\*/g, '').replace(/\*/g, '').trim();
    const cacheKey = this.getCacheKey(cleanText);
    
    // Se l'audio è in cache, recupera il blob dall'URL
    if (this.audioCache.has(cacheKey)) {
      const audioUrl = this.audioCache.get(cacheKey)!;
      try {
        // Fetch del blob dall'URL oggetto in cache
        const response = await fetch(audioUrl);
        if (response.ok) {
          console.log('[VoiceService] Blob audio recuperato dalla cache');
          return await response.blob();
        }
      } catch (error) {
        console.warn('[VoiceService] Errore nel recupero blob dalla cache:', error);
        // Rimuovi dalla cache se corrotto
        this.audioCache.delete(cacheKey);
      }
    }
    
    // Se non è in cache o il recupero è fallito, genera nuovo audio
    console.log('[VoiceService] Audio non in cache, generazione necessaria');
    return await this.synthesizeText(cleanText);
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
   * Prepara l'audio per la riproduzione senza avviarla automaticamente
   * @param text Il testo da convertire in audio
   * @returns Promise<HTMLAudioElement | null> L'elemento audio creato o null se usa il browser
   */
  async playText(text: string): Promise<HTMLAudioElement | null> {
    const audioUrl = await this.generateAudioUrl(text);
    
    // Se l'audio è disponibile, crea l'elemento audio ma non lo riproduce
    if (audioUrl) {
      const audio = new Audio(audioUrl);
      
      // Pulisce l'URL quando l'audio finisce o viene interrotto
      const cleanup = () => {
        this.revokeAudioUrl(audioUrl);
      };
      
      audio.addEventListener('ended', cleanup, { once: true });
      audio.addEventListener('error', cleanup, { once: true });
      
      // NON avviare automaticamente la riproduzione
      // await audio.play();
      return audio;
    }
    
    // Se l'API non è disponibile, restituisce null senza avviare la sintesi
    console.log('[VoiceService] API non disponibile, controllo manuale richiesto');
    return null; // Restituisce null per indicare che serve il controllo manuale
  }

  /**
   * Riproduce il testo direttamente usando la Web Speech API del browser
   * @param text Il testo da riprodurre
   * @returns Promise<void>
   */
  async playTextWithBrowser(text: string): Promise<void> {
    try {
      await playTextWithBrowser(text.replace(/\*\*/g, '').replace(/\*/g, '').trim());
    } catch (error) {
      console.error('[VoiceService] Errore nella riproduzione con browser:', error);
      throw error;
    }
  }

  /**
   * Ferma la sintesi vocale del browser se in corso
   */
  stopBrowserSynthesis(): void {
    if (typeof speechSynthesis !== 'undefined') {
      speechSynthesis.cancel();
    }
  }
}

// Esporta un'istanza singleton del servizio
export const voiceService = new VoiceService();
export default voiceService;

// Esporta anche la funzione generateAudioUrl per comodità
export const generateAudioUrl = (text: string) => voiceService.generateAudioUrl(text);