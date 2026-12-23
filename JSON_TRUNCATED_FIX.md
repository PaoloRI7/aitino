# Fix JSON Troncato - Risposta AI Incompleta

## Problema

Quando elabori documenti lunghi o complessi, l'AI può restituire una risposta JSON **troncata** (incompleta), causando errori come:

```json
{
  "error": {},
  "originalLength": 7058,
  "parsedLength": 7048,
  "jsonEnd": "...\"emoji\": \"💡\"        }"
}
```

Il JSON si interrompe improvvisamente senza completare tutti i campi richiesti (`flashcards` incomplete, `quiz` mancante, etc.).

---

## Causa

Il problema è dovuto al **limite di token di output** dell'AI:

1. **Token insufficienti**: Default era 4000, troppo basso per documenti lunghi
2. **Risposta troncata**: L'AI raggiunge il limite e si ferma a metà JSON
3. **Parsing fallisce**: Il JSON incompleto non può essere parsato correttamente

---

## Soluzione Implementata

### 1. **Aumento Default Token**

**Prima**: `VITE_AI_MAX_OUTPUT_TOKENS=4000`
**Dopo**: `VITE_AI_MAX_OUTPUT_TOKENS=6000`

Questo permette risposte più lunghe e complete.

### 2. **Gestione Intelligente JSON Incompleto**

Ho implementato un sistema di **riparazione automatica** in `geminiService.ts`:

```typescript
// Se JSON è troncato, trova ultimo } valido
const lastBraceIndex = cleanedJson.lastIndexOf('}');
if (lastBraceIndex > 0) {
    jsonToparse = cleanedJson.substring(0, lastBraceIndex + 1);
    console.log('JSON riparato parzialmente');
}
```

### 3. **Fallback per Campi Mancanti**

Se il JSON parziale può essere parsato ma manca campi, li completa automaticamente:

```typescript
if (!content.quiz || content.quiz.length === 0) {
    content.quiz = [{
        question: 'Quiz non disponibile',
        options: ['Risposta AI incompleta', 'Aumenta token massimi', 'Riduci numero pagine'],
        answer: 'Aumenta token massimi',
        explanation: 'La risposta dell\'AI è stata troncata prima di generare il quiz completo.'
    }];
}
```

### 4. **Logging Dettagliato**

Ora ricevi avvisi chiari in console:

```
⚠️ Risposta completata con dati parziali.
Considera di aumentare VITE_AI_MAX_OUTPUT_TOKENS da 4000 a 8000
o ridurre il numero di pagine.
```

---

## Come Risolvere

### Opzione 1: Aumenta i Token (Raccomandato)

Nel file `.env.local`:

```env
# Aumenta a 8000 per documenti lunghi
VITE_AI_MAX_OUTPUT_TOKENS=8000
```

**Quando usarlo**:
- Documenti di 3+ pagine
- Testi molto densi
- Se vedi warning "risposta incompleta"

**Pro**: Risposte complete e dettagliate
**Contro**: Generazione leggermente più lenta

### Opzione 2: Riduci Numero Pagine

Invece di elaborare 5 pagine alla volta, fai 2-3 pagine:

- Carica meno immagini per sessione
- Dividi documenti grandi in parti

**Quando usarlo**:
- Se hai limiti API stretti
- Se vuoi massima velocità
- Per test rapidi

**Pro**: Più veloce, nessun troncamento
**Contro**: Devi fare più elaborazioni separate

### Opzione 3: Usa Fast Mode (per testi semplici)

Nel prompt puoi ridurre la verbosità:

```env
VITE_AI_MAX_OUTPUT_TOKENS=4000
# Ma usa prompt più compatto (da implementare in UI)
```

---

## Configurazioni Raccomandate

### Per Documenti Brevi (1-2 pagine)
```env
VITE_AI_MAX_OUTPUT_TOKENS=4000
```

### Per Documenti Medi (3-4 pagine) - **Default Raccomandato**
```env
VITE_AI_MAX_OUTPUT_TOKENS=6000
```

### Per Documenti Lunghi (5+ pagine)
```env
VITE_AI_MAX_OUTPUT_TOKENS=8000
```

### Per Documenti Molto Complessi
```env
VITE_AI_MAX_OUTPUT_TOKENS=10000
# Nota: Verifica limiti API del tuo account Gemini
```

---

## Verifica della Configurazione

### 1. Controlla Token Attuali

Apri console browser durante elaborazione:

```
[Gemini generateStudyAids] Config: maxOutputTokens = 6000
```

### 2. Testa con Documento Lungo

1. Carica 3-4 pagine di testo denso
2. Avvia elaborazione
3. Controlla console:
   - ✅ **Nessun warning**: Tutto OK
   - ⚠️ **Warning "risposta parziale"**: Aumenta token

### 3. Verifica Campi Completi

Dopo elaborazione, controlla che ci siano:
- ✅ Title
- ✅ Full Text
- ✅ Summary (lungo e dettagliato)
- ✅ Key Points (3-5 punti)
- ✅ Flashcards (5-7 cards complete)
- ✅ Quiz (4-10 domande complete con spiegazioni)

---

## Troubleshooting

### Errore: "JSON troppo incompleto per essere riparato"

**Causa**: Risposta AI troppo troncata (< 50% del JSON)

**Soluzione**:
```env
# Raddoppia i token
VITE_AI_MAX_OUTPUT_TOKENS=12000
```

### Warning: "Risposta completata con dati parziali"

**Causa**: Alcuni campi mancanti ma JSON riparabile

**Cosa fa l'app**:
- Completa automaticamente con placeholder
- Mostra avviso in console
- Funzionalità base funziona

**Soluzione permanente**:
- Aumenta token gradualmente: 6000 → 8000 → 10000
- Riduci pagine elaborate

### Errore: "Risposta AI troncata o malformata"

**Causa**: JSON non parsabile nemmeno dopo riparazione

**Soluzione immediata**:
1. Riprova (il countdown fa retry automatico)
2. Se persiste, riduci numero pagine a 1-2
3. Aumenta `VITE_AI_MAX_OUTPUT_TOKENS` a 8000+

---

## Limiti API Gemini

Verifica i limiti del tuo account su [Google AI Studio](https://aistudio.google.com/):

| Piano | Max Output Tokens | RPM |
|-------|-------------------|-----|
| Free | 8192 | 15 |
| Pro | 32768 | 360 |

Se superi questi limiti, riceverai errori API.

---

## Best Practices

### ✅ Do

1. **Inizia con default** (6000 token)
2. **Aumenta gradualmente** se vedi warning
3. **Monitora console** per feedback
4. **Testa con documento tipo** prima di elaborazioni massive
5. **Considera di dividere** documenti molto lunghi

### ❌ Don't

1. **Non settare a 1000-2000**: Troppo basso, sempre troncato
2. **Non ignorare warning**: Indica problemi reali
3. **Non elaborare 10+ pagine insieme**: Rischio timeout
4. **Non impostare token troppo alti senza motivo**: Più lento senza benefici

---

## Monitoring

### Console Browser

Durante elaborazione, cerca questi log:

```javascript
// ✅ Tutto OK
[Gemini generateStudyAids] Risposta ricevuta, parsing...
[Gemini generateStudyAids] Lunghezza risposta: 6848
✓ 140 modules transformed

// ⚠️ Warning - aumenta token
[Gemini generateStudyAids] JSON incompleto ricevuto, tentativo riparazione...
[Gemini generateStudyAids] Campi mancanti rilevati: ["quiz"]
⚠️ Risposta completata con dati parziali. Aumenta VITE_AI_MAX_OUTPUT_TOKENS

// ❌ Errore critico - token insufficienti
[Gemini generateStudyAids] Errore parsing JSON
Risposta AI troncata. Aumenta VITE_AI_MAX_OUTPUT_TOKENS (attuale: 4000)
```

---

## Riepilogo Veloce

**Problema**: JSON troncato, campi mancanti

**Fix Immediato**:
```env
# .env.local
VITE_AI_MAX_OUTPUT_TOKENS=8000
```

**Restart app**:
```bash
npm run dev
```

**Test**: Elabora stesso documento → Dovrebbe essere completo

---

## File Modificati

1. [config/aiPrompts.ts](config/aiPrompts.ts) - Default token aumentato a 6000
2. [services/geminiService.ts](services/geminiService.ts) - Riparazione automatica JSON
3. [.env.example](.env.example) - Raccomandazioni token

---

**Nota**: Questa fix è **retrocompatibile**. Se già hai `.env.local` con token custom, mantiene il tuo valore. I nuovi default (6000) si applicano solo a nuove installazioni.

---

**Fine del Documento** 📄
