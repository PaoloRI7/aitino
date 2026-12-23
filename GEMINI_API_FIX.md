# Fix API Google Gemini

## Problema
L'API `@google/genai` versione 1.15.0 ha una struttura diversa da quella prevista inizialmente.

**IMPORTANTE**: I modelli Gemini 1.5 sono stati deprecati. Ora si usa **gemini-2.5-flash** che è il modello più recente e performante.

## Correzioni Applicate

### 1. Inizializzazione Client
```typescript
// ❌ PRIMA (ERRATO)
const genAI = new GoogleGenerativeAI(GEMINI_API_KEY || '');

// ✅ DOPO (CORRETTO)
const genAI = new GoogleGenAI({ apiKey: GEMINI_API_KEY || '' });
```

### 2. Generazione Contenuti (generateContent)
```typescript
// ❌ PRIMA (ERRATO)
const model = genAI.getGenerativeModel({
    model: 'gemini-1.5-flash',
    generationConfig: { ... }
});
const result = await model.generateContent([prompt, ...images]);

// ✅ DOPO (CORRETTO)
const result = await genAI.models.generateContent({
    model: 'gemini-2.5-flash',  // Modello aggiornato alla versione 2.5
    contents: [{
        parts: [
            { text: prompt },
            ...imageParts
        ]
    }],
    config: {
        responseMimeType: 'application/json',
        maxOutputTokens: 4000
    }
});
```

### 3. Accesso alla Risposta
```typescript
// ❌ PRIMA (ERRATO)
const response = result.response;
const jsonText = response.text();

// ✅ DOPO (CORRETTO)
const jsonText = result.text || '';
```

### 4. Streaming Chat
```typescript
// ❌ PRIMA (ERRATO)
const model = genAI.getGenerativeModel({...});
const chatSession = model.startChat({...});
const result = await chatSession.sendMessageStream(message);

// ✅ DOPO (CORRETTO)
const result = await genAI.models.generateContentStream({
    model: 'gemini-2.5-flash',  // Modello aggiornato alla versione 2.5
    contents: chatHistory,
    config: {
        systemInstruction: { parts: [{ text: instruction }] },
        maxOutputTokens: 1000
    }
});

for await (const chunk of result) {
    const text = chunk.text || '';
    // usa il testo
}
```

### 5. Gestione Chat History
```typescript
// ✅ Gestione manuale della storia
let chatHistory: Array<{
    role: string,
    parts: Array<{text: string}>
}> = [];

// Aggiungi messaggio utente
chatHistory.push({
    role: 'user',
    parts: [{ text: message }]
});

// Dopo la risposta, aggiungi messaggio del model
chatHistory.push({
    role: 'model',
    parts: [{ text: response }]
});
```

## Struttura Parametri API

### GenerateContentParameters
```typescript
{
    model: string;              // es: 'gemini-2.5-flash' (versione 2.5 è la più recente)
    contents: ContentListUnion; // Array di contenuti
    config?: {                  // NON "generationConfig"!
        responseMimeType?: string;
        maxOutputTokens?: number;
        systemInstruction?: { parts: [{text: string}] };
        // ... altri parametri
    }
}
```

### Formato Immagini
```typescript
{
    inlineData: {
        mimeType: 'image/jpeg',
        data: base64String  // Senza prefisso "data:image/jpeg;base64,"
    }
}
```

## File Modificati
- `services/geminiService.ts`

## Riferimenti
- Package: `@google/genai@1.15.0`
- Documentazione: https://ai.google.dev/gemini-api/docs
- Type definitions: `node_modules/@google/genai/dist/web/web.d.ts`
- Modelli disponibili: https://ai.google.dev/gemini-api/docs/models/gemini

## Note Versioni Modelli

### Modelli Correnti (2025)
- ✅ **gemini-2.5-flash** - Modello principale consigliato (miglior rapporto prezzo/prestazioni)
- ✅ **gemini-2.5-pro** - Modello avanzato per ragionamento complesso
- ✅ **gemini-2.0-flash** - Generazione precedente

### Modelli Deprecati
- ❌ **gemini-1.5-flash** - Non più supportato su v1beta
- ❌ **gemini-1.5-pro** - Non più supportato su v1beta
- ❌ **gemini-pro** - Versione legacy deprecata
