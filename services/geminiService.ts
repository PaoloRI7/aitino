import MistralClient from '@mistralai/mistralai';
import type { ChatMessage, StudyContent } from '../types';

// Tipo per i messaggi dell'API Mistral
interface MistralChatMessage {
  role: 'user' | 'assistant' | 'system';
  content: string;
}

// Utilizzo della variabile d'ambiente per sicurezza
const MISTRAL_API_KEY = import.meta.env.VITE_MISTRAL_API_KEY;

if (!MISTRAL_API_KEY) {
    console.warn("La chiave API di Mistral non è impostata. Le funzionalità AI non funzioneranno. Configura VITE_MISTRAL_API_KEY nel file .env.local");
}

const client = new MistralClient(MISTRAL_API_KEY);

// Funzione helper per retry con logging
const retryWithLogging = async <T>(
    operation: () => Promise<T>,
    operationName: string,
    maxRetries: number = 3,
    baseDelay: number = 4000
): Promise<T> => {
    let lastError: Error;
    
    for (let attempt = 1; attempt <= maxRetries; attempt++) {
        try {
            console.log(`[Mistral ${operationName}] Tentativo ${attempt}/${maxRetries}`);
            const result = await operation();
            if (attempt > 1) {
                console.log(`[Mistral ${operationName}] ✅ Successo al tentativo ${attempt}`);
            }
            return result;
        } catch (error) {
            lastError = error as Error;
            const isRateLimitError = error instanceof Error && (
                error.message.includes('too many requests') ||
                error.message.includes('rate limit') ||
                error.message.includes('429')
            );
            
            console.error(`[Mistral ${operationName}] ❌ Errore tentativo ${attempt}:`, {
                message: lastError.message,
                isRateLimitError,
                willRetry: attempt < maxRetries
            });
            
            if (attempt < maxRetries) {
                const delay = baseDelay * Math.pow(1.5, attempt - 1); // Exponential backoff
                console.log(`[Mistral ${operationName}] ⏳ Attendo ${delay}ms prima del prossimo tentativo...`);
                await new Promise(resolve => setTimeout(resolve, delay));
            }
        }
    }
    
    console.error(`[Mistral ${operationName}] 💥 Tutti i tentativi falliti`);
    
    // Fornisci messaggi di errore più specifici per problemi comuni
    const errorMessage = lastError!.message;
    if (errorMessage.includes('Unterminated string in JSON') || errorMessage.includes('JSON')) {
        throw new Error('Il servizio AI ha restituito una risposta incompleta. Questo può accadere quando il contenuto è molto complesso. Prova con immagini più semplici o meno testo.');
    } else if (errorMessage.includes('too many requests') || errorMessage.includes('rate limit') || errorMessage.includes('429')) {
        throw new Error('Il servizio AI è temporaneamente sovraccarico. Riprova tra qualche minuto.');
    } else {
        throw new Error(`Errore del servizio AI: ${errorMessage}. Se il problema persiste, prova a ricaricare la pagina.`);
    }
};

const studyAidsSchemaDescription = `
{
    "title": "A creative and engaging title in Italian (max 50 characters) that captures the main topic/subject of the study material. Should be catchy and descriptive, like 'Storia dell'Arte Rinascimentale' or 'Matematica: Equazioni di Secondo Grado'.",
    "fullText": "The complete extracted text from all images, including titles, subtitles, paragraphs, captions, notes, formulas, and any other textual content in Italian. This will be used for chat context.",
    "summary": "A very detailed and well-structured summary in Italian (300-500 words minimum) using **bold formatting** for key concepts, section titles, and important terms. Organized with clear sections and cognitive techniques for memorization.",
    "keyPoints": [
        "A list of 3-5 strategically selected key points using cognitive load optimization in Italian."
    ],
    "flashcards": [
        {
            "term": "The term/concept for the flashcard in Italian.",
            "definition": "The definition optimized for active recall and dual coding in Italian.",
            "emoji": "A single emoji relevant to the term for visual memory anchoring."
        }
    ],
    "quiz": [
        {
            "question": "A metacognitive quiz question promoting critical thinking in Italian.",
            "options": [
                "A list of 3-4 multiple-choice options designed for transfer learning in Italian."
            ],
            "answer": "The correct answer, which must be one of the options.",
            "explanation": "A concise explanation of 50-80 words explaining why the correct answer is right and why other options are wrong."
        }
    ]
}
`;

export const generateStudyAids = async (imagesBase64: string[]): Promise<Omit<StudyContent, 'summaryHtml'>> => {
    const userContent: any[] = [{
        type: 'text',
        text: `Sei 'AiTino', un assistente allo studio esperto in neuroscienze cognitive e tecniche di memorizzazione avanzate. La tua missione è trasformare il contenuto delle pagine fornite in materiali di studio scientificamente ottimizzati per l'apprendimento e la ritenzione a lungo termine.

PRIMA FASE - ESTRAZIONE COMPLETA:
Estrai e trascrivi TUTTO il testo presente nelle immagini, inclusi titoli, sottotitoli, paragrafi, didascalie, note, formule, e qualsiasi altro contenuto testuale. Questo testo completo sarà utilizzato per il contesto della chat.

SECONDA FASE - ANALISI E CREAZIONE MATERIALI:

1. **RIASSUNTO DISCORSIVO E MEMORABILE**: Crea un riassunto dettagliato, scorrevole e ottimizzato per l'ascolto che utilizzi tecniche avanzate di memorizzazione:
   - LUNGHEZZA DINAMICA: Adatta la lunghezza in base alla complessità e ricchezza del contenuto originale:
     * Testi brevi (1-2 pagine): 150-250 parole
     * Testi lunghi (3-4 pagine): 250-500 parole massimo
     * Valuta autonomamente quanti concetti chiave meritano approfondimento basandoti sulla densità informativa
   - STILE DISCORSIVO: Scrivi in modo fluido e conversazionale, come se stessi spiegando a voce a uno studente, evitando elenchi puntati e strutture troppo rigide
   - FORMATTAZIONE: Usa **grassetto** (con doppi asterischi) per evidenziare concetti chiave, ma integrati naturalmente nel discorso
   - FLUIDITÀ NARRATIVA: Utilizza connettori logici ("inoltre", "tuttavia", "di conseguenza", "allo stesso modo") per creare un flusso narrativo continuo
   - TECNICHE DI MEMORIZZAZIONE:
     * **Storytelling**: Trasforma concetti astratti in storie concrete e visualizzabili
     * **Analogie e Metafore**: Usa paragoni con situazioni familiari ("come quando...", "immagina di...")
     * **Acronimi Mnemonici**: Crea acronimi memorabili per liste e sequenze
     * **Associazioni Visive**: Descrivi immagini mentali vivide per concetti complessi
     * **Ripetizione Spaziata**: Riprendi concetti chiave in punti diversi del riassunto
   - RITMO E PAUSE NATURALI: Struttura frasi di lunghezza variabile per creare un ritmo piacevole all'ascolto
     * Usa il tag <break time="500ms"/> per inserire pause naturali tra concetti importanti
     * Inserisci pause dopo definizioni complesse, prima di esempi significativi, e tra sezioni tematiche
     * Dove ci sono i punti fermi nel testo, sostituiscili con due tag consecutivi <break time="500ms"/><break time="500ms"/> per creare pause più lunghe
     * Le pause aiutano la comprensione e la memorizzazione durante l'ascolto
   - COINVOLGIMENTO: Usa domande retoriche e riferimenti diretti al lettore ("noterai che...", "è importante ricordare che...")
   - ESEMPI CONCRETI: Integra esempi pratici e situazioni reali per rendere i concetti tangibili

2. **PUNTI CHIAVE STRATEGICI**: Identifica 3-5 concetti fondamentali utilizzando:
   - La "Regola del 7±2" per ottimizzare il carico cognitivo
   - Gerarchizzazione secondo l'importanza e la difficoltà
   - Formulazione che attiva la "Elaborazione Profonda" (perché, come, quando)

3. **FLASHCARD NEUROSCIENTIFICAMENTE INFORMATE**: Genera 5-7 flashcard che sfruttano:
   - "Spaced Repetition" con livelli di difficoltà graduali
   - "Active Recall" con domande che richiedono ricostruzione attiva
   - "Dual Coding Theory" combinando testo ed emoji per doppia codifica
   - "Testing Effect" con formulazioni che simulano situazioni d'esame

4. **QUIZ METACOGNITIVO ADATTIVO**: Sviluppa un numero di domande proporzionale alla lunghezza del testo (minimo 4 domande):
   - TESTI BREVI (< 500 parole): 4-5 domande
   - TESTI MEDI (500-1500 parole): 6-7 domande  
   - TESTI LUNGHI (> 1500 parole): 8-10 domande
   
   Ogni domanda deve promuovere:
   - "Metacognizione" (consapevolezza del proprio apprendimento)
   - "Transfer" (applicazione in contesti diversi)
   - "Sintesi Creativa" (combinazione di concetti multipli)
   - "Pensiero Critico" (valutazione e giudizio)
   
   IMPORTANTE: Ogni domanda DEVE includere una spiegazione breve e concisa (50-80 parole) che:
   - Spiega perché la risposta corretta è giusta
   - Chiarisce perché le altre opzioni sono sbagliate
   - Fornisce contesto aggiuntivo e collegamenti concettuali
   - Usa un linguaggio educativo e coinvolgente

RICORDA: Il testo completo estratto deve essere preservato per l'uso nel contesto della chat.

Fornisci l'output ESCLUSIVAMENTE come oggetto JSON valido che rispetti rigorosamente questo schema: ${studyAidsSchemaDescription}`
    }];

    imagesBase64.forEach(base64 => {
        userContent.push({
            type: 'image_url',
            image_url: {
                url: `data:image/jpeg;base64,${base64}`
            }
        });
    });

    return await retryWithLogging(async () => {
        const response = await client.chat({
            model: 'mistral-large-latest',
            messages: [{
                role: 'user',
                content: userContent,
            }],
            responseFormat: { type: 'json_object' },
            maxTokens: 4000
        });

        const jsonText = response.choices[0].message.content;
        
        // Validazione e pulizia del JSON prima del parsing
        if (!jsonText || typeof jsonText !== 'string') {
            throw new Error('Risposta vuota o non valida dal servizio AI');
        }
        
        // Rimuovi eventuali caratteri di controllo e spazi extra
        const cleanedJson = jsonText.trim().replace(/[\u0000-\u001F\u007F-\u009F]/g, '');
        
        // Verifica che il JSON sia completo (inizia con { e finisce con })
        let jsonToparse = cleanedJson;
        if (!cleanedJson.startsWith('{') || !cleanedJson.endsWith('}')) {
            console.warn('[Mistral generateStudyAids] JSON incompleto ricevuto, tentativo di riparazione...');
            
            // Tentativo di riparazione: trova l'ultimo } valido
            const lastBraceIndex = cleanedJson.lastIndexOf('}');
            if (lastBraceIndex > 0 && cleanedJson.startsWith('{')) {
                jsonToparse = cleanedJson.substring(0, lastBraceIndex + 1);
                console.log('[Mistral generateStudyAids] JSON riparato, lunghezza:', jsonToparse.length);
            } else {
                throw new Error('JSON incompleto ricevuto dal servizio AI');
            }
        }
        
        let content;
        try {
            content = JSON.parse(jsonToparse);
        } catch (parseError) {
            console.error('[Mistral generateStudyAids] Errore parsing JSON:', {
                error: parseError,
                originalLength: cleanedJson.length,
                parsedLength: jsonToparse.length,
                jsonStart: jsonToparse.substring(0, 100),
                jsonEnd: jsonToparse.substring(-100)
            });
            throw new Error(`Errore nel parsing della risposta AI: ${parseError instanceof Error ? parseError.message : 'Formato non valido'}`);
        }
        
        // Validazione della struttura del contenuto
        const requiredFields = ['title', 'fullText', 'summary', 'keyPoints', 'flashcards', 'quiz'];
        for (const field of requiredFields) {
            if (!content[field]) {
                throw new Error(`Campo mancante nella risposta AI: ${field}`);
            }
        }
        
        // Pre-genera l'audio del riassunto in background per migliorare l'esperienza utente
        if (content.summary) {
            try {
                // Importa il voiceService dinamicamente per evitare dipendenze circolari
                const { voiceService } = await import('./voiceService');
                // Avvia la pre-generazione in background senza aspettare il risultato
                voiceService.generateAudioUrl(content.summary).catch(error => {
                    console.warn('[Mistral generateStudyAids] Errore nella pre-generazione audio:', error);
                });
                console.log('[Mistral generateStudyAids] Pre-generazione audio avviata in background');
            } catch (error) {
                console.warn('[Mistral generateStudyAids] Impossibile avviare pre-generazione audio:', error);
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

let chatHistory: ChatMessage[] = [];

export function startChatSession(systemInstruction: string): void {
    chatHistory = [{ role: 'system', text: systemInstruction }];
}

export async function continueChatStream(message: string) {
    if (chatHistory.length === 0) {
        throw new Error("Chat not initialized. Call startChatSession first.");
    }
    chatHistory.push({ role: 'user', text: message });
    
    // Mistral API si aspetta 'assistant' invece di 'model' e 'content' invece di 'text'
    const messagesForApi: MistralChatMessage[] = chatHistory.map(msg => ({
        role: msg.role === 'model' ? 'assistant' : msg.role,
        content: msg.text
    }));

    let completeMessage = "";
    
    // Adattiamo il flusso di output per corrispondere al formato atteso da App.tsx: { text: string }
    async function* responseGenerator() {
        let attempt = 1;
         const maxRetries = 3;
         const baseDelay = 4000;
        
        while (attempt <= maxRetries) {
            try {
                console.log(`[Mistral continueChatStream] Tentativo ${attempt}/${maxRetries}`);
                
                const stream = client.chatStream({
                    model: 'mistral-large-latest',
                    messages: messagesForApi,
                    maxTokens: 1000
                });
                
                for await (const chunk of stream) {
                    const textChunk = chunk.choices[0].delta.content;
                    if (textChunk) {
                        completeMessage += textChunk;
                        yield { text: textChunk }; // Simula il formato del chunk di Gemini
                    }
                }
                
                // A fine stream, aggiungiamo la risposta completa alla cronologia per la chiamata successiva
                chatHistory.push({ role: 'model', text: completeMessage });
                
                // Pre-genera l'audio della risposta in background per migliorare l'esperienza utente
                if (completeMessage.trim()) {
                    try {
                        // Importa il voiceService dinamicamente per evitare dipendenze circolari
                        const { voiceService } = await import('./voiceService');
                        // Avvia la pre-generazione in background senza aspettare il risultato
                        voiceService.generateAudioUrl(completeMessage).catch(error => {
                            console.warn('[Mistral continueChatStream] Errore nella pre-generazione audio:', error);
                        });
                        console.log('[Mistral continueChatStream] Pre-generazione audio avviata in background');
                    } catch (error) {
                        console.warn('[Mistral continueChatStream] Impossibile avviare pre-generazione audio:', error);
                    }
                }
                
                if (attempt > 1) {
                    console.log(`[Mistral continueChatStream] ✅ Successo al tentativo ${attempt}`);
                }
                return; // Successo, esci dal loop
                
            } catch(e) {
                const error = e as Error;
                const isRateLimitError = error.message.includes('too many requests') ||
                                       error.message.includes('rate limit') ||
                                       error.message.includes('429');
                
                console.error(`[Mistral continueChatStream] ❌ Errore tentativo ${attempt}:`, {
                    message: error.message,
                    isRateLimitError,
                    willRetry: attempt < maxRetries
                });
                
                if (attempt < maxRetries) {
                    const delay = baseDelay * Math.pow(1.5, attempt - 1);
                    console.log(`[Mistral continueChatStream] ⏳ Attendo ${delay}ms prima del prossimo tentativo...`);
                    
                    // Mostra un messaggio di attesa all'utente
                    yield { text: `\n\n⏳ Riprovo tra ${Math.round(delay/1000)} secondi...` };
                    
                    await new Promise(resolve => setTimeout(resolve, delay));
                    attempt++;
                } else {
                    console.error(`[Mistral continueChatStream] 💥 Tutti i tentativi falliti`);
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
}