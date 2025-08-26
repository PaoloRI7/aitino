/**
 * Voice Service per la sintesi vocale tramite API esterna
 */

interface VoiceRequest {
  text: string;
  format: 'mp3';
}

class VoiceService {
  private readonly apiUrl = '/api/voice'; // Usa il proxy Vite
  private audioCache = new Map<string, string>(); // Cache per gli URL audio pre-generati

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
   * Genera audio da testo utilizzando l'API esterna
   * @param text Il testo da convertire in audio
   * @returns Promise<Blob> L'audio in formato MP3
   */
  async synthesizeText(text: string): Promise<Blob> {

    if (!text || text.trim().length === 0) {
      throw new Error('Text cannot be empty');
    }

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
        body: JSON.stringify(requestBody)
      });

      if (!response.ok) {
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

      return audioBlob;
    } catch (error) {
      console.error('Error synthesizing text to speech:', error);
      throw error;
    }
  }

  /**
   * Genera un URL oggetto per riprodurre l'audio
   * @param text Il testo da convertire in audio
   * @returns Promise<string> URL dell'audio generato
   */
  async generateAudioUrl(text: string): Promise<string> {
    const cleanText = text.replace(/\*\*/g, '').replace(/\*/g, '').trim();
    const cacheKey = this.getCacheKey(cleanText);
    
    // Controlla se l'audio è già in cache
    if (this.audioCache.has(cacheKey)) {
      console.log('[VoiceService] Audio trovato in cache');
      return this.audioCache.get(cacheKey)!;
    }
    
    console.log('[VoiceService] Generazione nuovo audio...');
    const audioBlob = await this.synthesizeText(cleanText);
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
   * Riproduce direttamente l'audio generato dal testo
   * @param text Il testo da convertire e riprodurre
   * @returns Promise<HTMLAudioElement> L'elemento audio creato
   */
  async playText(text: string): Promise<HTMLAudioElement> {
    const audioUrl = await this.generateAudioUrl(text);
    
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
}

// Esporta un'istanza singleton del servizio
export const voiceService = new VoiceService();
export default voiceService;

// Esporta anche la funzione generateAudioUrl per comodità
export const generateAudioUrl = (text: string) => voiceService.generateAudioUrl(text);