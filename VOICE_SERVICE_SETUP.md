# Voice Service Setup - Server-to-Server Proxy

## Problema CORS Risolto

Il servizio di generazione audio **NON deve** essere chiamato direttamente dal browser perché causa errori CORS. La soluzione è configurare un proxy **server-to-server** che gestisce le chiamate e l'autenticazione.

---

## Architettura

```
Browser (Client)          Server (Proxy)              Voice API
    |                          |                          |
    |  POST /api/voice         |                          |
    |------------------------->|                          |
    |  (no auth headers)       |  POST /speak             |
    |                          |------------------------->|
    |                          |  + Authorization: Basic   |
    |                          |                          |
    |                          |<-------------------------|
    |<-------------------------|                          |
    |  Audio Blob              |                          |
```

**Vantaggi**:
- ✅ Nessun errore CORS
- ✅ Credenziali API non esposte al client
- ✅ Controllo centralizzato
- ✅ Possibilità di caching/rate limiting server-side

---

## Setup Sviluppo (Vite Dev Server)

### 1. Configura variabili d'ambiente

File `.env.local`:
```env
VITE_VOICE_API_URL=/api/voice
VITE_VOICE_API_USERNAME=your_username
VITE_VOICE_API_PASSWORD=your_password
```

### 2. Vite Proxy (già configurato)

Il file `vite.config.ts` ha già il proxy configurato:

```typescript
server: {
  proxy: {
    '/api/voice': {
      target: 'https://paolo-voice.spg0lb.easypanel.host',
      changeOrigin: true,
      rewrite: (path) => path.replace(/^\/api\/voice/, '/speak'),
      configure: (proxy, options) => {
        proxy.on('proxyReq', (proxyReq, req, res) => {
          const username = env.VITE_VOICE_API_USERNAME;
          const password = env.VITE_VOICE_API_PASSWORD;
          const auth = Buffer.from(`${username}:${password}`).toString('base64');
          proxyReq.setHeader('Authorization', `Basic ${auth}`);
        });
      }
    }
  }
}
```

### 3. Test in Sviluppo

```bash
npm run dev
```

Il browser chiama `/api/voice`, Vite proxy inoltra a `https://paolo-voice.spg0lb.easypanel.host/speak` con autenticazione.

---

## Setup Produzione (Nginx)

### 1. Installa Nginx

```bash
sudo apt update
sudo apt install nginx
```

### 2. Crea configurazione

Copia il file `nginx.conf.example` in `/etc/nginx/sites-available/aitino`:

```bash
sudo cp nginx.conf.example /etc/nginx/sites-available/aitino
```

### 3. Genera credenziali Base64

```bash
echo -n "username:password" | base64
```

Esempio: `admin:secret123` → `YWRtaW46c2VjcmV0MTIz`

### 4. Modifica configurazione nginx

Apri `/etc/nginx/sites-available/aitino` e sostituisci:

```nginx
proxy_set_header Authorization "Basic <BASE64_ENCODED>";
```

Con:

```nginx
proxy_set_header Authorization "Basic YWRtaW46c2VjcmV0MTIz";
```

### 5. Abilita sito e testa

```bash
# Abilita sito
sudo ln -s /etc/nginx/sites-available/aitino /etc/nginx/sites-enabled/

# Testa configurazione
sudo nginx -t

# Riavvia nginx
sudo systemctl restart nginx
```

### 6. Build e deploy app

```bash
# Build app
npm run build

# Copia dist in server
scp -r dist/* user@server:/var/www/aitino/dist/

# Oppure se usi git
git push
# E poi sul server:
cd /var/www/aitino
git pull
npm install
npm run build
```

---

## Configurazione Alternativa: Variabili d'Ambiente Nginx

Per maggiore sicurezza, puoi usare variabili d'ambiente invece di hardcodare le credenziali.

### Opzione 1: File env in systemd

```bash
# /etc/systemd/system/nginx.service.d/override.conf
[Service]
Environment="VOICE_API_AUTH=Basic YWRtaW46c2VjcmV0MTIz"
```

Poi in nginx:
```nginx
location /api/voice {
    set $voice_auth $VOICE_API_AUTH;
    proxy_set_header Authorization $voice_auth;
    # ...
}
```

### Opzione 2: Include file separato

Crea `/etc/nginx/secrets/voice-api.conf` con permessi 600:
```nginx
set $voice_api_auth "Basic YWRtaW46c2VjcmV0MTIz";
```

In nginx config principale:
```nginx
location /api/voice {
    include /etc/nginx/secrets/voice-api.conf;
    proxy_set_header Authorization $voice_api_auth;
    # ...
}
```

---

## Testing

### Test manuale con curl

```bash
# Test diretto all'API voice (dovrebbe dare CORS error dal browser)
curl -X POST https://paolo-voice.spg0lb.easypanel.host/speak \
  -H "Content-Type: application/json" \
  -H "Authorization: Basic $(echo -n 'username:password' | base64)" \
  -d '{"text":"Ciao","format":"mp3"}' \
  --output test.mp3

# Test attraverso il proxy (dovrebbe funzionare)
curl -X POST http://your-domain.com/api/voice \
  -H "Content-Type: application/json" \
  -d '{"text":"Ciao","format":"mp3"}' \
  --output test.mp3
```

### Verifica log nginx

```bash
sudo tail -f /var/nginx/access.log
sudo tail -f /var/nginx/error.log
```

Dovresti vedere:
```
POST /api/voice 200 (successo)
```

### Verifica da browser

1. Apri Developer Tools → Network
2. Usa funzione audio nell'app
3. Controlla richiesta `/api/voice`:
   - ✅ Status: 200
   - ✅ Type: audio/mpeg
   - ✅ Nessun header `Authorization` visibile (gestito server-side)

---

## Troubleshooting

### Errore CORS persiste

**Problema**: Nginx non configurato o app fa richieste dirette.

**Soluzione**:
1. Verifica `VITE_VOICE_API_URL=/api/voice` (non URL esterno)
2. Testa nginx: `sudo nginx -t`
3. Controlla log nginx

### 401 Unauthorized

**Problema**: Credenziali errate nel proxy.

**Soluzione**:
1. Verifica credenziali Base64: `echo "YWRtaW46c2VjcmV0MTIz" | base64 -d`
2. Controlla header in nginx config
3. Testa con curl diretto all'API

### 502 Bad Gateway

**Problema**: Nginx non riesce a raggiungere l'API voice.

**Soluzione**:
1. Verifica URL target in nginx: `https://paolo-voice.spg0lb.easypanel.host`
2. Testa connettività: `curl https://paolo-voice.spg0lb.easypanel.host/speak`
3. Controlla firewall

### 504 Gateway Timeout

**Problema**: Generazione audio troppo lenta.

**Soluzione**:
1. Aumenta timeout nginx:
   ```nginx
   proxy_read_timeout 120s;
   ```
2. Usa testi più brevi
3. Considera caching lato server

---

## Sicurezza

### ✅ Best Practices Implementate

1. **Credenziali mai esposte al client**
   - Nessun `Authorization` header dal browser
   - Credenziali solo in server config

2. **Proxy server-to-server**
   - Richieste originate dal server
   - Nessun problema CORS

3. **HTTPS in produzione**
   - Certificato SSL/TLS
   - Redirect HTTP → HTTPS

### ⚠️ Raccomandazioni Aggiuntive

1. **Ruota credenziali regolarmente**
   ```bash
   # Genera nuove ogni 90 giorni
   echo -n "user:$(openssl rand -base64 32)" | base64
   ```

2. **Rate limiting**
   ```nginx
   limit_req_zone $binary_remote_addr zone=voice:10m rate=10r/m;
   location /api/voice {
       limit_req zone=voice burst=5;
       # ...
   }
   ```

3. **Monitoring**
   - Log tutte le richieste `/api/voice`
   - Alert su errori 4xx/5xx
   - Metriche utilizzo

---

## Deployment Checklist

- [ ] `.env.local` configurato in sviluppo
- [ ] Test proxy Vite funzionante
- [ ] Credenziali Base64 generate
- [ ] `nginx.conf` configurato su server
- [ ] Nginx testato: `sudo nginx -t`
- [ ] App deployed: `npm run build`
- [ ] Test funzionale da produzione
- [ ] Certificato SSL installato
- [ ] Monitoring attivo
- [ ] Backup credenziali in password manager

---

## Riassunto Comandi

```bash
# Setup iniziale server
sudo apt install nginx
sudo cp nginx.conf.example /etc/nginx/sites-available/aitino
sudo ln -s /etc/nginx/sites-available/aitino /etc/nginx/sites-enabled/

# Genera credenziali
echo -n "username:password" | base64

# Testa e riavvia
sudo nginx -t
sudo systemctl restart nginx

# Deploy app
npm run build
scp -r dist/* user@server:/var/www/aitino/dist/
```

---

**Fine della guida** ✨

Per supporto: controlla i log nginx e browser console.
