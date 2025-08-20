import MistralClient, { type ChatMessage as MistralChatMessage } from '@mistralai/mistralai';
import type { ChatMessage, StudyContent } from '../types';

// Utilizzo della variabile d'ambiente per sicurezza
const MISTRAL_API_KEY = import.meta.env.VITE_MISTRAL_API_KEY;

if (!MISTRAL_API_KEY) {
    console.warn("La chiave API di Mistral non è impostata. Le funzionalità AI non funzioneranno. Configura VITE_MISTRAL_API_KEY nel file .env.local");
}

const client = new MistralClient(MISTRAL_API_KEY);

const studyAidsSchemaDescription = `
{
    "summary": "A cohesive and detailed summary in Italian of the provided text pages.",
    "keyPoints": [
        "A list of 3-5 key points highlighting the most important information in Italian."
    ],
    "flashcards": [
        {
            "term": "The term/concept for the flashcard in Italian.",
            "definition": "The definition of the term in Italian.",
            "emoji": "A single emoji relevant to the term."
        }
    ],
    "quiz": [
        {
            "question": "The quiz question in Italian.",
            "options": [
                "A list of 3-4 multiple-choice options in Italian."
            ],
            "answer": "The correct answer, which must be one of the options."
        }
    ]
}
`;

export const generateStudyAids = async (imagesBase64: string[]): Promise<Omit<StudyContent, 'summaryHtml'>> => {
    const userContent: any[] = [{
        type: 'text',
        text: `Sei 'AiTino', un assistente allo studio magico e amichevole. Analizza il contenuto di queste pagine di libro e genera materiali di studio. Fornisci: 1. Un riassunto coeso e dettagliato in italiano. 2. Un elenco di 3-5 punti chiave che evidenziano le informazioni più importanti. 3. Un set di 5-7 flashcard con termine, definizione e un'emoji. 4. Un quiz con 3-5 domande a scelta multipla sugli argomenti principali. Fornisci l'output ESCLUSIVAMENTE come oggetto JSON che aderisca a questo schema: ${studyAidsSchemaDescription}`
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
            responseFormat: { type: 'json_object' }
        });

        const jsonText = response.choices[0].message.content;
        const content = JSON.parse(jsonText);
        
        return { summary: content.summary, keyPoints: content.keyPoints, flashcards: content.flashcards, quiz: content.quiz };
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