import { GoogleGenAI } from '@google/genai';
import type { StudyContent } from '../types';
import { AI_CONFIG, STUDY_GENERATION_PROMPT, STUDY_SCHEMA_DESCRIPTION, SYSTEM_PROMPTS } from '../config/aiPrompts';

// Utilizzo della variabile d'ambiente per sicurezza
const GEMINI_API_KEY = import.meta.env.VITE_GEMINI_API_KEY;

if (!GEMINI_API_KEY) {
    console.warn("La chiave API di Gemini non è impostata. Le funzionalità AI non funzioneranno. Configura VITE_GEMINI_API_KEY nel file .env.local");
}

const genAI = new GoogleGenAI({ apiKey: GEMINI_API_KEY || '' });

// Funzione helper per retry con logging - usa config centralizzata
const retryWithLogging = async <T>(
    operation: () => Promise<T>,
    operationName: string,
    maxRetries: number = AI_CONFIG.retryAttempts,
    baseDelay: number = AI_CONFIG.retryDelay
): Promise<T> => {
    let lastError: Error;

    for (let attempt = 1; attempt <= maxRetries; attempt++) {
        try {
            console.log(`[Gemini ${operationName}] Tentativo ${attempt}/${maxRetries}`);
            const result = await operation();
            if (attempt > 1) {
                console.log(`[Gemini ${operationName}] ✅ Successo al tentativo ${attempt}`);
            }
            return result;
        } catch (error) {
            lastError = error as Error;
            const isRateLimitError = error instanceof Error && (
                error.message.includes('too many requests') ||
                error.message.includes('rate limit') ||
                error.message.includes('429') ||
                error.message.includes('RESOURCE_EXHAUSTED')
            );

            console.error(`[Gemini ${operationName}] ❌ Errore tentativo ${attempt}:`, {
                message: lastError.message,
                isRateLimitError,
                willRetry: attempt < maxRetries
            });

            if (attempt < maxRetries) {
                const delay = baseDelay * Math.pow(1.5, attempt - 1); // Exponential backoff
                console.log(`[Gemini ${operationName}] ⏳ Attendo ${delay}ms prima del prossimo tentativo...`);
                await new Promise(resolve => setTimeout(resolve, delay));
            }
        }
    }

    console.error(`[Gemini ${operationName}] 💥 Tutti i tentativi falliti`);

    // Fornisci messaggi di errore più specifici per problemi comuni
    const errorMessage = lastError!.message;
    if (errorMessage.includes('Unterminated string in JSON') || errorMessage.includes('JSON')) {
        throw new Error('Il servizio AI ha restituito una risposta incompleta. Questo può accadere quando il contenuto è molto complesso. Prova con immagini più semplici o meno testo.');
    } else if (errorMessage.includes('too many requests') || errorMessage.includes('rate limit') || errorMessage.includes('429') || errorMessage.includes('RESOURCE_EXHAUSTED')) {
        throw new Error('Il servizio AI è temporaneamente sovraccarico. Riprova tra qualche minuto.');
    } else {
        throw new Error(`Errore del servizio AI: ${errorMessage}. Se il problema persiste, prova a ricaricare la pagina.`);
    }
};

// Schema e prompt importati da config centralizzata
const studyAidsSchemaDescription = STUDY_SCHEMA_DESCRIPTION;

export const generateStudyAids = async (imagesBase64: string[]): Promise<Omit<StudyContent, 'summaryHtml'>> => {
    // Prompt completo importato da configurazione centralizzata
    const prompt = `${STUDY_GENERATION_PROMPT}

Fornisci l'output ESCLUSIVAMENTE come oggetto JSON valido che rispetti rigorosamente questo schema: ${studyAidsSchemaDescription}`;

    // Converti le immagini base64 in formato inline data per Gemini
    const imageParts = imagesBase64.map(base64 => ({
        inlineData: {
            mimeType: 'image/jpeg',
            data: base64
        }
    }));

    return await retryWithLogging(async () => {
        console.log('[Gemini generateStudyAids] Inizializzazione modello...');

        console.log('[Gemini generateStudyAids] Invio richiesta con', imageParts.length, 'immagini...');

        let result;
        try {
            result = await genAI.models.generateContent({
                model: AI_CONFIG.model,
                contents: [
                    {
                        parts: [
                            { text: prompt },
                            ...imageParts
                        ]
                    }
                ],
                config: {
                    responseMimeType: 'application/json',
                    maxOutputTokens: AI_CONFIG.maxOutputTokens,
                    temperature: AI_CONFIG.temperature
                }
            });
        } catch (error) {
            console.error('[Gemini generateStudyAids] Errore durante generateContent:', error);
            const errorMessage = error instanceof Error ? error.message : String(error);

            // Analizza errori comuni
            if (errorMessage.includes('API_KEY_INVALID') || errorMessage.includes('API key')) {
                throw new Error('Chiave API Gemini non valida. Verifica che VITE_GEMINI_API_KEY sia configurata correttamente nel file .env.local');
            } else if (errorMessage.includes('QUOTA_EXCEEDED') || errorMessage.includes('quota')) {
                throw new Error('Quota API Gemini esaurita. Attendi qualche minuto o verifica i limiti del tuo account su Google AI Studio.');
            } else if (errorMessage.includes('INVALID_ARGUMENT') || errorMessage.includes('invalid')) {
                throw new Error('Formato immagine non valido. Assicurati che le immagini siano in formato JPEG/PNG valido.');
            } else if (errorMessage.includes('RESOURCE_EXHAUSTED')) {
                throw new Error('Troppe richieste simultanee a Gemini. Attendi qualche secondo e riprova.');
            }

            throw new Error(`Errore Gemini API: ${errorMessage}`);
        }

        console.log('[Gemini generateStudyAids] Risposta ricevuta, parsing...');
        const jsonText = result.text || '';

        console.log('[Gemini generateStudyAids] Lunghezza risposta:', jsonText?.length || 0);

        // Validazione e pulizia del JSON prima del parsing
        if (!jsonText || typeof jsonText !== 'string') {
            throw new Error('Risposta vuota o non valida dal servizio AI');
        }

        // Rimuovi eventuali caratteri di controllo e spazi extra
        const cleanedJson = jsonText.trim().replace(/[\u0000-\u001F\u007F-\u009F]/g, '');

        // Verifica che il JSON sia completo (inizia con { e finisce con })
        let jsonToparse = cleanedJson;
        let isIncomplete = false;

        if (!cleanedJson.startsWith('{') || !cleanedJson.endsWith('}')) {
            console.warn('[Gemini generateStudyAids] JSON incompleto ricevuto, tentativo di riparazione automatica...');
            isIncomplete = true;

            // Tentativo di riparazione: trova l'ultimo } valido
            const lastBraceIndex = cleanedJson.lastIndexOf('}');
            if (lastBraceIndex > 0 && cleanedJson.startsWith('{')) {
                jsonToparse = cleanedJson.substring(0, lastBraceIndex + 1);
                console.log('[Gemini generateStudyAids] JSON riparato parzialmente, lunghezza:', jsonToparse.length);
            } else {
                throw new Error('JSON troppo incompleto per essere riparato automaticamente. Aumenta VITE_AI_MAX_OUTPUT_TOKENS nelle variabili d\'ambiente.');
            }
        }

        let content;
        try {
            content = JSON.parse(jsonToparse);
        } catch (parseError) {
            console.error('[Gemini generateStudyAids] Errore parsing JSON:', {
                error: parseError,
                originalLength: cleanedJson.length,
                parsedLength: jsonToparse.length,
                jsonStart: jsonToparse.substring(0, 100),
                jsonEnd: jsonToparse.substring(Math.max(0, jsonToparse.length - 100))
            });
            throw new Error(`Risposta AI troncata o malformata. Prova ad aumentare VITE_AI_MAX_OUTPUT_TOKENS (attuale: ${AI_CONFIG.maxOutputTokens}) o riduci il numero di pagine.`);
        }

        // Validazione e riparazione campi mancanti
        const requiredFields = ['title', 'fullText', 'summary', 'keyPoints', 'flashcards', 'quiz'];
        const missingFields: string[] = [];

        for (const field of requiredFields) {
            if (!content[field]) {
                missingFields.push(field);
            }
        }

        // Se ci sono campi mancanti, completa con valori di fallback
        if (missingFields.length > 0) {
            console.warn('[Gemini generateStudyAids] Campi mancanti rilevati:', missingFields);

            // Se il JSON era incompleto e mancano campi critici, usa fallback
            if (!content.title) content.title = 'Materiale di Studio';
            if (!content.fullText) content.fullText = content.summary || 'Testo non disponibile';
            if (!content.summary) content.summary = content.fullText?.substring(0, 500) || 'Riassunto non disponibile';
            if (!content.keyPoints || !Array.isArray(content.keyPoints) || content.keyPoints.length === 0) {
                content.keyPoints = ['Punto chiave non disponibile - risposta AI incompleta'];
            }
            if (!content.flashcards || !Array.isArray(content.flashcards) || content.flashcards.length === 0) {
                content.flashcards = [{
                    term: 'Flashcard non disponibile',
                    definition: 'La risposta AI è stata troncata. Aumenta VITE_AI_MAX_OUTPUT_TOKENS.',
                    emoji: '⚠️'
                }];
            }
            if (!content.quiz || !Array.isArray(content.quiz) || content.quiz.length === 0) {
                content.quiz = [{
                    question: 'Quiz non disponibile',
                    options: ['Risposta AI incompleta', 'Aumenta token massimi', 'Riduci numero pagine'],
                    answer: 'Aumenta token massimi',
                    explanation: 'La risposta dell\'AI è stata troncata prima di generare il quiz completo.'
                }];
            }

            console.warn('[Gemini generateStudyAids] ⚠️ Risposta completata con dati parziali. Considera di aumentare VITE_AI_MAX_OUTPUT_TOKENS da', AI_CONFIG.maxOutputTokens, 'a 8000 o ridurre il numero di pagine.');
        }

        // Pre-genera l'audio del riassunto in background per migliorare l'esperienza utente
        if (content.summary) {
            try {
                // Importa il voiceService dinamicamente per evitare dipendenze circolari
                const { voiceService } = await import('./voiceService');
                // Avvia la pre-generazione in background senza aspettare il risultato
                voiceService.generateAudioUrl(content.summary).catch(error => {
                    console.warn('[Gemini generateStudyAids] Errore nella pre-generazione audio:', error);
                });
                console.log('[Gemini generateStudyAids] Pre-generazione audio avviata in background');
            } catch (error) {
                console.warn('[Gemini generateStudyAids] Impossibile avviare pre-generazione audio:', error);
            }
        }

        return {
            title: content.title,
            fullText: content.fullText,
            summary: content.summary,
            keyPoints: content.keyPoints,
            flashcards: content.flashcards,
            quiz: content.quiz
        };
    }, 'generateStudyAids');
};

let chatHistory: Array<{role: string, parts: Array<{text: string}>}> = [];
let systemInstruction: string = '';

export function startChatSession(instruction: string): void {
    systemInstruction = instruction;
    chatHistory = [];
}

export async function continueChatStream(message: string) {
    if (!systemInstruction && chatHistory.length === 0) {
        throw new Error("Chat not initialized. Call startChatSession first.");
    }

    let completeMessage = "";

    // Aggiungi messaggio dell'utente alla storia
    chatHistory.push({
        role: 'user',
        parts: [{ text: message }]
    });

    async function* responseGenerator() {
        let attempt = 1;
        const maxRetries = AI_CONFIG.retryAttempts;
        const baseDelay = AI_CONFIG.retryDelay;

        while (attempt <= maxRetries) {
            try {
                console.log(`[Gemini continueChatStream] Tentativo ${attempt}/${maxRetries}`);

                const result = await genAI.models.generateContentStream({
                    model: AI_CONFIG.model,
                    contents: chatHistory,
                    config: {
                        systemInstruction: systemInstruction ? { parts: [{ text: systemInstruction }] } : undefined,
                        maxOutputTokens: 1000,
                        temperature: AI_CONFIG.temperature
                    }
                });

                for await (const chunk of result) {
                    const textChunk = chunk.text || '';
                    if (textChunk) {
                        completeMessage += textChunk;
                        yield { text: textChunk };
                    }
                }

                // Aggiungi la risposta completa alla storia
                if (completeMessage) {
                    chatHistory.push({
                        role: 'model',
                        parts: [{ text: completeMessage }]
                    });
                }

                // Pre-genera l'audio della risposta in background per migliorare l'esperienza utente
                if (completeMessage.trim()) {
                    try {
                        const { voiceService } = await import('./voiceService');
                        voiceService.generateAudioUrl(completeMessage).catch(error => {
                            console.warn('[Gemini continueChatStream] Errore nella pre-generazione audio:', error);
                        });
                        console.log('[Gemini continueChatStream] Pre-generazione audio avviata in background');
                    } catch (error) {
                        console.warn('[Gemini continueChatStream] Impossibile avviare pre-generazione audio:', error);
                    }
                }

                if (attempt > 1) {
                    console.log(`[Gemini continueChatStream] ✅ Successo al tentativo ${attempt}`);
                }
                return; // Successo, esci dal loop

            } catch(e) {
                const error = e as Error;
                const isRateLimitError = error.message.includes('too many requests') ||
                                       error.message.includes('rate limit') ||
                                       error.message.includes('429') ||
                                       error.message.includes('RESOURCE_EXHAUSTED');

                console.error(`[Gemini continueChatStream] ❌ Errore tentativo ${attempt}:`, {
                    message: error.message,
                    isRateLimitError,
                    willRetry: attempt < maxRetries
                });

                if (attempt < maxRetries) {
                    const delay = baseDelay * Math.pow(1.5, attempt - 1);
                    console.log(`[Gemini continueChatStream] ⏳ Attendo ${delay}ms prima del prossimo tentativo...`);

                    // Mostra un messaggio di attesa all'utente
                    yield { text: `\n\n⏳ Riprovo tra ${Math.round(delay/1000)} secondi...` };

                    await new Promise(resolve => setTimeout(resolve, delay));
                    attempt++;
                } else {
                    console.error(`[Gemini continueChatStream] 💥 Tutti i tentativi falliti`);
                    // Invia un chunk di errore da visualizzare nell'interfaccia utente
                    yield { text: `\n\n**Sistema temporaneamente sovraccarico** 🚫\n\nIl servizio AI è molto affollato in questo momento. Ti consiglio di riprovare tra qualche minuto quando il traffico sarà diminuito.\n\n*Errore tecnico: ${error.message}*` };
                    return;
                }
            }
        }
    }

    return responseGenerator();
}

export function endChatSession(): void {
    chatHistory = [];
    systemInstruction = '';
}