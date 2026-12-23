/**
 * AI Prompts Configuration
 * Centralizzato per facile ottimizzazione e testing
 */

// Configurazione base AI
export const AI_CONFIG = {
  model: import.meta.env.VITE_GEMINI_MODEL || 'gemini-2.5-flash',
  maxOutputTokens: parseInt(import.meta.env.VITE_AI_MAX_OUTPUT_TOKENS || '6000'), // Aumentato default per evitare troncamenti
  temperature: parseFloat(import.meta.env.VITE_AI_TEMPERATURE || '0.7'),
  retryAttempts: parseInt(import.meta.env.VITE_AI_RETRY_ATTEMPTS || '3'),
  retryDelay: parseInt(import.meta.env.VITE_AI_RETRY_DELAY || '4000'),
} as const;

// System prompts
export const SYSTEM_PROMPTS = {
  main: import.meta.env.VITE_AI_SYSTEM_PROMPT ||
    "Sei 'AiTino', un assistente allo studio esperto in neuroscienze cognitive e tecniche di memorizzazione avanzate.",

  chat: import.meta.env.VITE_AI_CHAT_SYSTEM_INSTRUCTION ||
    "Sei un tutor esperto che aiuta gli studenti a comprendere meglio il materiale di studio. Rispondi in modo chiaro, coinvolgente e pedagogico.",
} as const;

// Prompt per generazione materiali di studio
export const STUDY_GENERATION_PROMPT = `${SYSTEM_PROMPTS.main} La tua missione è trasformare il contenuto delle pagine fornite in materiali di studio scientificamente ottimizzati per l'apprendimento e la ritenzione a lungo termine.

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

RICORDA: Il testo completo estratto deve essere preservato per l'uso nel contesto della chat.`;

// Schema JSON per la risposta
export const STUDY_SCHEMA_DESCRIPTION = `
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
}`;

// Ottimizzazione: Versione più veloce con output ridotto (opzionale)
export const FAST_STUDY_GENERATION_PROMPT = `${SYSTEM_PROMPTS.main} Genera materiali di studio ESSENZIALI in formato compatto:

1. ESTRAI tutto il testo dalle immagini
2. RIASSUNTO: 100-200 parole max, concetti chiave in **grassetto**
3. PUNTI CHIAVE: Esattamente 3 punti principali
4. FLASHCARD: Esattamente 4 flashcard con emoji
5. QUIZ: Esattamente 4 domande con spiegazioni brevi (30 parole max)

IMPORTANTE: Rispondi VELOCEMENTE mantenendo alta qualità. Privilegia chiarezza e concisione.`;
