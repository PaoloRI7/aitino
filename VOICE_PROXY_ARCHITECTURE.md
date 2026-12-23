# Voice Proxy Architecture - Come Funziona

## Architettura Corretta

```
┌─────────────────────────────────────────────────────────────┐
│                        Browser (Client)                      │
│                                                               │
│  voiceService.ts                                             │
│    ↓                                                          │
│  fetch('/api/voice')  ← SEMPRE questo URL, hardcoded        │
└────────────────────────┬────────────────────────────────────┘
                         │
                         │ HTTP Request
                         ↓
┌─────────────────────────────────────────────────────────────┐
│                   Proxy Server (Vite/Nginx)                  │
│                                                               │
│  vite.config.ts (dev) o nginx.conf (prod)                   │
│    ↓                                                          │
│  Legge VITE_VOICE_API_URL da .env                           │
│  Target: https://paolo-voice.spg0lb.easypanel.host          │
│    ↓                                                          │
│  Aggiunge Authorization: Basic xxx                           │
│  Rewrite: /api/voice → /speak                               │
└────────────────────────┬────────────────────────────────────┘
                         │
                         │ HTTP Request + Auth
                         ↓
┌─────────────────────────────────────────────────────────────┐
│              Voice Service Esterno (paolo-voice)             │
│                                                               │
│  Riceve: POST /speak                                         │
│  Con: Authorization: Basic paolo:paolo123                   │
│    ↓                                                          │
│  Genera audio MP3                                            │
│    ↓                                                          │
│  Risponde: audio/mpeg blob                                   │
└─────────────────────────────────────────────────────────────┘
```

---

## File e Ruoli

### 1. **Browser (voiceService.ts)**

**Responsabilità**: Chiama sempre `/api/voice`

```typescript
// services/voiceService.ts
constructor() {
  // HARDCODED - non legge VITE_VOICE_API_URL
  this.apiUrl = '/api/voice';  // ← Browser chiama SEMPRE questo
}

async synthesizeText(text: string) {
  const response = await fetch(this.apiUrl, {  // ← Chiama /api/voice
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ text, format: 'mp3' })
  });
  // NO Authorization header qui - gestito dal proxy
}
```

**✅ Vantaggi**:
- Nessun URL esterno esposto al client
- Nessuna credenziale nel bundle JavaScript
- Nessun problema CORS

---

### 2. **Proxy Vite (vite.config.ts)** - SVILUPPO

**Responsabilità**: Inoltra richieste `/api/voice` all'URL esterno

```typescript
// vite.config.ts
export default defineConfig(({ mode }) => {
    const env = loadEnv(mode, '.', '');
    return {
      server: {
        proxy: {
          '/api/voice': {
            // Legge URL da .env.local
            target: env.VITE_VOICE_API_URL || 'https://paolo-voice.spg0lb.easypanel.host',
            changeOrigin: true,
            rewrite: (path) => path.replace(/^\/api\/voice/, '/speak'),
            configure: (proxy) => {
              proxy.on('proxyReq', (proxyReq) => {
                // Aggiunge autenticazione dal .env.local
                const username = env.VITE_VOICE_API_USERNAME;
                const password = env.VITE_VOICE_API_PASSWORD;
                const auth = Buffer.from(`${username}:${password}`).toString('base64');
                proxyReq.setHeader('Authorization', `Basic ${auth}`);
              });
            }
          }
        }
      }
    };
});
```

**✅ Come Funziona**:
1. Browser chiama: `fetch('http://localhost:5174/api/voice', ...)`
2. Vite intercetta: `/api/voice`
3. Vite legge: `VITE_VOICE_API_URL` da `.env.local`
4. Vite inoltra a: `https://paolo-voice.../speak`
5. Vite aggiunge: `Authorization: Basic xxx`
6. Voice service risponde
7. Vite inoltra risposta al browser

---

### 3. **Proxy Nginx (nginx.conf)** - PRODUZIONE

**Responsabilità**: Stessa cosa di Vite, ma in produzione

```nginx
location /api/voice {
    rewrite ^/api/voice(.*)$ /speak$1 break;

    # Questo URL deve corrispondere a VITE_VOICE_API_URL del tuo .env
    proxy_pass https://paolo-voice.spg0lb.easypanel.host;

    # Aggiungi autenticazione (genera con: echo -n "user:pass" | base64)
    proxy_set_header Authorization "Basic cGFvbG86cGFvbG8xMjM=";

    proxy_set_header Host paolo-voice.spg0lb.easypanel.host;
    # ... altri headers
}
```

**✅ Come Funziona**:
1. Browser chiama: `fetch('https://aitino.it/api/voice', ...)`
2. Nginx intercetta: `/api/voice`
3. Nginx inoltra a: `https://paolo-voice.../speak`
4. Nginx aggiunge: `Authorization: Basic xxx`
5. Voice service risponde
6. Nginx inoltra risposta al browser

---

## Variabili d'Ambiente (.env.local)

```env
# URL del servizio voice ESTERNO
# Usato da: vite.config.ts proxy (dev) e nginx.conf (prod)
# NON usato da: browser/voiceService.ts
VITE_VOICE_API_URL=https://paolo-voice.spg0lb.easypanel.host

# Credenziali autenticazione
# Usate da: vite.config.ts proxy (dev) e nginx.conf (prod)
# NON usate da: browser/voiceService.ts
VITE_VOICE_API_USERNAME=paolo
VITE_VOICE_API_PASSWORD=paolo123
```

**⚠️ IMPORTANTE**:
- `VITE_VOICE_API_URL` **non** deve essere `/api/voice`
- `VITE_VOICE_API_URL` **deve** essere l'URL completo del servizio esterno
- Browser **mai** vede questo URL
- Browser **sempre** chiama `/api/voice`

---

## Cambiare Voice Service

Se vuoi usare un altro servizio vocale:

### STEP 1: Aggiorna .env.local
```env
VITE_VOICE_API_URL=https://nuovo-voice-service.com
VITE_VOICE_API_USERNAME=nuovo_user
VITE_VOICE_API_PASSWORD=nuova_password
```

### STEP 2: Riavvia dev server
```bash
# Ferma (Ctrl+C) e riavvia
npm run dev
```

### STEP 3: (Solo produzione) Aggiorna nginx.conf
```nginx
location /api/voice {
    proxy_pass https://nuovo-voice-service.com;
    proxy_set_header Authorization "Basic <nuovo_base64>";
}
```

**Nessuna modifica al codice necessaria!**

---

## Debugging

### Verifica Configurazione Corretta

Apri console browser e cerca:

```javascript
[VoiceService] Configurazione: {
  clientUrl: "/api/voice",  // ✅ Corretto
  proxyTarget: "https://paolo-voice.spg0lb.easypanel.host",  // ✅ Corretto
  note: "Client chiama sempre /api/voice, proxy inoltra a proxyTarget"
}
```

### Verifica Network Tab

Quando usi audio player, nel tab Network dovresti vedere:

```
✅ Request URL: http://localhost:5174/api/voice
✅ Status: 200 OK
✅ Type: audio/mpeg
✅ NO richieste a paolo-voice.spg0lb.easypanel.host
```

Se vedi:
```
❌ Request URL: https://paolo-voice.spg0lb.easypanel.host/speak
❌ Status: (failed) CORS error
```

**Problema**: voiceService.ts sta usando `VITE_VOICE_API_URL` invece di `/api/voice`

---

## Errori Comuni

### ❌ Errore 1: CORS Error

**Sintomo**:
```
Access to fetch at 'https://paolo-voice.../speak' from origin 'http://localhost:5174'
has been blocked by CORS policy
```

**Causa**: Browser chiama direttamente URL esterno

**Fix**: Verifica che `voiceService.ts` abbia:
```typescript
this.apiUrl = '/api/voice';  // NON VITE_VOICE_API_URL!
```

### ❌ Errore 2: 401 Unauthorized

**Sintomo**: Request a `/api/voice` fallisce con 401

**Causa**: Proxy non aggiunge autenticazione

**Fix Dev**: Verifica `.env.local`:
```env
VITE_VOICE_API_USERNAME=paolo
VITE_VOICE_API_PASSWORD=paolo123
```

**Fix Prod**: Verifica `nginx.conf`:
```nginx
proxy_set_header Authorization "Basic cGFvbG86cGFvbG8xMjM=";
```

Rigenera Base64:
```bash
echo -n "paolo:paolo123" | base64
```

### ❌ Errore 3: Proxy non funziona

**Sintomo**: Request a `/api/voice` va in timeout

**Fix Dev**:
1. Verifica Vite sia avviato: `npm run dev`
2. Verifica proxy config in `vite.config.ts`
3. Controlla console Vite per errori

**Fix Prod**:
1. Testa nginx: `sudo nginx -t`
2. Riavvia: `sudo systemctl restart nginx`
3. Controlla log: `sudo tail -f /var/log/nginx/error.log`

---

## Riassunto Veloce

| Cosa | Valore | Dove |
|------|--------|------|
| Browser chiama | `/api/voice` | Hardcoded in voiceService.ts |
| Proxy target | Da `.env` | VITE_VOICE_API_URL |
| Credenziali | Da `.env` | VITE_VOICE_API_USERNAME/PASSWORD |
| Auth header | Aggiunto da proxy | Mai dal browser |

**Regola d'oro**: Browser **sempre** chiama `/api/voice`, proxy **sempre** inoltra a URL esterno.

---

**Fine del Documento** 📡
