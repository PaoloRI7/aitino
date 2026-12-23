# Migrazione da Mistral AI a Google Gemini AI Studio

## Modifiche Effettuate

Ho sostituito con successo le API di Mistral con Google Gemini AI Studio. Ecco cosa è stato fatto:

### 1. File Modificati

#### `services/geminiService.ts`
- Sostituito `@mistralai/mistralai` con `@google/genai`
- Aggiornato il client da `MistralClient` a `GoogleGenerativeAI`
- Modificato il modello da `mistral-large-latest` a `gemini-1.5-flash`
- Adattato la gestione delle immagini al formato Gemini (inlineData)
- Aggiornato la gestione dello streaming per la chat

#### `package.json`
- Rimossa dipendenza `@mistralai/mistralai`
- Rinominato progetto da `aitino-mistral` a `aitino-gemini`

#### `.env.example`
- Rimossa `VITE_MISTRAL_API_KEY`
- Aggiornata `VITE_GEMINI_API_KEY` come variabile principale

#### `index.html`
- Rimosso import map per `@mistralai/mistralai`

#### `metadata.json`
- Aggiornata descrizione per menzionare Google Gemini AI

#### `components/IconComponents.tsx`
- Creata nuova icona `GeminiIcon` (stelline)
- Mantenuto alias `MistralIcon` per retrocompatibilità

### 2. Modelli Utilizzati

- **Generazione contenuti di studio**: `gemini-1.5-flash`
- **Chat interattiva**: `gemini-1.5-flash`

Questi modelli offrono:
- Multimodalità (testo + immagini)
- Supporto JSON nativo
- Streaming per risposte real-time
- Ottimo rapporto qualità/costo

## Setup

### 1. Ottieni la tua API Key

1. Vai su [Google AI Studio](https://aistudio.google.com/app/apikey)
2. Accedi con il tuo account Google
3. Clicca su "Create API Key"
4. Copia la chiave generata

### 2. Configura le Variabili d'Ambiente

Crea un file `.env.local` nella root del progetto:

```env
VITE_GEMINI_API_KEY=la_tua_chiave_api_qui
VITE_SUPABASE_URL=your_supabase_url_here
VITE_SUPABASE_ANON_KEY=your_supabase_anon_key_here
VITE_VOICE_API_USERNAME=your_voice_api_username_here
VITE_VOICE_API_PASSWORD=your_voice_api_password_here
```

### 3. Installa le Dipendenze

```bash
npm install
```

Questo installerà automaticamente `@google/genai` e rimuoverà le vecchie dipendenze di Mistral.

### 4. Avvia l'Applicazione

```bash
npm run dev
```

## Differenze Principali

### Mistral → Gemini

| Aspetto | Mistral | Gemini |
|---------|---------|--------|
| Modello principale | `mistral-large-latest` | `gemini-1.5-flash` |
| Formato immagini | `image_url` con base64 URL | `inlineData` con MIME type |
| Response format | `responseFormat: { type: 'json_object' }` | `responseMimeType: 'application/json'` |
| Chat history | Gestita manualmente | Gestita dal SDK con `startChat()` |
| System instruction | Passato come messaggio | Passato come parametro del modello |

## Vantaggi di Gemini

1. **Gratuito**: Google offre un generous free tier
2. **Veloce**: `gemini-1.5-flash` è ottimizzato per la velocità
3. **Multimodale**: Supporto nativo per immagini
4. **JSON nativo**: Migliore gestione dell'output strutturato
5. **Chat integrata**: SDK gestisce automaticamente la storia della conversazione

## Troubleshooting

### Errore: "API key not found"
Assicurati di aver creato il file `.env.local` con `VITE_GEMINI_API_KEY`

### Errore: "RESOURCE_EXHAUSTED"
Hai raggiunto il limite di rate. Attendi qualche minuto prima di riprovare.

### Errore: "Invalid API key"
Verifica che la chiave API sia corretta e attiva su Google AI Studio.

## Note Importanti

- Le API Key di Google Gemini hanno limiti di rate. Per l'uso in produzione, considera di configurare quote e monitoring.
- Il modello `gemini-1.5-flash` è ottimizzato per velocità e costi ridotti, ideale per questa applicazione.
- Per applicazioni enterprise, considera `gemini-1.5-pro` per risultati di qualità ancora superiore.

## Supporto

Per problemi o domande:
- [Documentazione Google Gemini](https://ai.google.dev/docs)
- [Google AI Studio](https://aistudio.google.com/)
