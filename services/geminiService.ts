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

const studyAidsSchemaDescription = `
{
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
            "answer": "The correct answer, which must be one of the options."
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

1. **RIASSUNTO DETTAGLIATO E ORGANIZZATO**: Crea un riassunto molto dettagliato e ben strutturato che utilizzi tecniche di psicologia cognitiva:
   - LUNGHEZZA: Almeno 300-500 parole per coprire tutti gli aspetti importanti
   - FORMATTAZIONE: Usa **grassetto** (con doppi asterischi) per evidenziare concetti chiave, titoli di sezioni, termini importanti e definizioni
   - STRUTTURA: Organizza in sezioni logiche con titoli in grassetto (es. **Concetti Fondamentali**, **Processi Chiave**, **Applicazioni Pratiche**)
   - GERARCHIA: Segui la "Piramide della Conoscenza" (fatti → concetti → principi → applicazioni)
   - CHUNKING: Raggruppa informazioni correlate in paragrafi tematici ben definiti
   - COLLEGAMENTI: Crea collegamenti espliciti tra nuovi concetti e conoscenze pregresse
   - MEMORIZZAZIONE: Integra "Ancore Mnemoniche" (acronimi, rime, associazioni) per i concetti chiave
   - NARRATIVA: Utilizza la "Tecnica della Storia" per rendere memorabili sequenze e processi
   - PATTERN: Evidenzia in grassetto pattern ricorrenti e strutture logiche

2. **PUNTI CHIAVE STRATEGICI**: Identifica 3-5 concetti fondamentali utilizzando:
   - La "Regola del 7±2" per ottimizzare il carico cognitivo
   - Gerarchizzazione secondo l'importanza e la difficoltà
   - Formulazione che attiva la "Elaborazione Profonda" (perché, come, quando)

3. **FLASHCARD NEUROSCIENTIFICAMENTE INFORMATE**: Genera 5-7 flashcard che sfruttano:
   - "Spaced Repetition" con livelli di difficoltà graduali
   - "Active Recall" con domande che richiedono ricostruzione attiva
   - "Dual Coding Theory" combinando testo ed emoji per doppia codifica
   - "Testing Effect" con formulazioni che simulano situazioni d'esame

4. **QUIZ METACOGNITIVO**: Sviluppa 3-5 domande che promuovono:
   - "Metacognizione" (consapevolezza del proprio apprendimento)
   - "Transfer" (applicazione in contesti diversi)
   - "Sintesi Creativa" (combinazione di concetti multipli)
   - "Pensiero Critico" (valutazione e giudizio)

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

    try {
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
        const content = JSON.parse(jsonText);
        
        return { fullText: content.fullText, summary: content.summary, keyPoints: content.keyPoints, flashcards: content.flashcards, quiz: content.quiz };
    } catch(e) {
        console.error("Mistral API error in generateStudyAids:", e);
        throw new Error("Errore durante la comunicazione con l'IA di Mistral. Controlla la tua chiave API e la connessione.");
    }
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

    const stream = client.chatStream({
        model: 'mistral-large-latest',
        messages: messagesForApi,
        maxTokens: 1000
    });
    
    let completeMessage = "";
    // Adattiamo il flusso di output per corrispondere al formato atteso da App.tsx: { text: string }
    async function* responseGenerator() {
        try {
            for await (const chunk of stream) {
                const textChunk = chunk.choices[0].delta.content;
                if (textChunk) {
                    completeMessage += textChunk;
                    yield { text: textChunk }; // Simula il formato del chunk di Gemini
                }
            }
            // A fine stream, aggiungiamo la risposta completa alla cronologia per la chiamata successiva
            chatHistory.push({ role: 'model', text: completeMessage });
        } catch(e) {
            console.error("Mistral API error in continueChatStream:", e);
            // Invia un chunk di errore da visualizzare nell'interfaccia utente
            yield { text: `\n\n**Errore:** Impossibile continuare la chat. ${e instanceof Error ? e.message : 'Unknown error'}` };
        }
    }

    return responseGenerator();
}

export function endChatSession(): void {
    chatHistory = [];
}