# Deployment su EasyPanel

Questa guida ti aiuterà a pubblicare l'applicazione Aitino su un server utilizzando EasyPanel.

## Prerequisiti

1. Account EasyPanel attivo
2. Repository GitHub con il codice dell'applicazione
3. Variabili d'ambiente configurate per Supabase

## Metodo 1: Deploy da Repository GitHub (Raccomandato)

### Passo 1: Preparazione del Repository

1. Assicurati che tutti i file siano committati nel tuo repository GitHub:
   - `Dockerfile`
   - `nginx.conf`
   - `.dockerignore`
   - Codice sorgente dell'applicazione

### Passo 2: Configurazione su EasyPanel

1. Accedi al tuo pannello EasyPanel
2. Clicca su "Create New Service"
3. Seleziona "App" come tipo di servizio
4. Scegli "GitHub" come sorgente
5. Connetti il tuo repository GitHub
6. Seleziona il branch (solitamente `main` o `master`)

### Passo 3: Configurazione Build

1. **Build Method**: Seleziona "Dockerfile"
2. **Dockerfile Path**: `./Dockerfile` (se il Dockerfile è nella root)
3. **Build Context**: `./`

### Passo 4: Configurazione Variabili d'Ambiente

Aggiungi le seguenti variabili d'ambiente:

```
VITE_SUPABASE_URL=your_supabase_url
VITE_SUPABASE_ANON_KEY=your_supabase_anon_key
VITE_MISTRAL_API_KEY=your_mistral_api_key
VITE_VOICE_API_USERNAME=your_voice_api_username
VITE_VOICE_API_PASSWORD=your_voice_api_password
```

**IMPORTANTE**: Su EasyPanel, devi configurare queste variabili in due posti:
1. **Build Args**: Nella sezione "Build Arguments" durante la creazione del servizio
2. **Environment Variables**: Nella sezione "Environment Variables" per il runtime

Le variabili VITE_ sono necessarie durante il build per essere incorporate nell'applicazione, mentre le credenziali dell'API vocale sono necessarie anche a runtime per il proxy nginx.

**Nota sull'API Vocale**: Le variabili `VITE_VOICE_API_USERNAME` e `VITE_VOICE_API_PASSWORD` sono utilizzate per l'autenticazione Basic Auth verso l'API vocale esterna. Assicurati di configurarle correttamente sia come Build Args che come Environment Variables.

### Passo 5: Configurazione Rete

1. **Port**: `80` (porta esposta dal container)
2. **Domain**: Configura il tuo dominio personalizzato o usa quello fornito da EasyPanel
3. **HTTPS**: EasyPanel gestisce automaticamente i certificati SSL

### Passo 6: Deploy

1. Clicca su "Create" per avviare il deployment
2. EasyPanel builderà automaticamente l'immagine Docker
3. Una volta completato, l'app sarà accessibile tramite l'URL fornito

## Metodo 2: Deploy da Immagine Docker Pre-builddata

### Passo 1: Build Locale dell'Immagine

```bash
# Build dell'immagine Docker
docker build -t aitino-app .

# Tag per il registry
docker tag aitino-app your-registry/aitino-app:latest

# Push al registry
docker push your-registry/aitino-app:latest
```

### Passo 2: Configurazione su EasyPanel

1. Seleziona "Docker Image" come sorgente
2. Inserisci l'URL dell'immagine: `your-registry/aitino-app:latest`
3. Configura le variabili d'ambiente come nel Metodo 1
4. Imposta la porta su `80`

## Configurazione Avanzata

### Auto-Deploy

Per abilitare il deploy automatico ad ogni push:

1. Vai nelle impostazioni del servizio
2. Abilita "Auto Deploy"
3. Seleziona il branch da monitorare

### Scaling

1. Configura il numero di istanze desiderate
2. Imposta i limiti di CPU e memoria
3. Configura l'auto-scaling se necessario

### Monitoraggio

1. Utilizza i log di EasyPanel per monitorare l'applicazione
2. Configura gli health checks se necessario
3. Imposta le notifiche per gli errori

## Risoluzione Problemi

### Errore Build Docker

Se il build Docker fallisce con errori di script:

1. **Verifica file**: Assicurati che `docker-entrypoint.sh` e `nginx.conf.template` esistano nella root del progetto
2. **Permessi**: I file devono essere leggibili durante il build
3. **Encoding**: Assicurati che `docker-entrypoint.sh` abbia line endings Unix (LF)

### Build Fallisce

1. Controlla i log di build in EasyPanel
2. Verifica che tutte le dipendenze siano specificate in `package.json`
3. Assicurati che il Dockerfile sia corretto

### App Non Si Avvia

1. Controlla i log del container
2. Verifica che la porta 80 sia esposta correttamente
3. Controlla le variabili d'ambiente

### Problemi di Routing

1. Verifica che `nginx.conf` sia configurato correttamente
2. Assicurati che il routing SPA sia abilitato

### Problemi di Connessione a Supabase

1. Verifica che le variabili d'ambiente siano configurate correttamente
2. Controlla che l'URL di Supabase sia accessibile dal server
3. Verifica le policy RLS di Supabase

### Problemi con l'API Vocale (Errore 405)

Se ricevi errori "405 Not Allowed" per l'API vocale:

1. **Verifica le credenziali**: Assicurati che `VITE_VOICE_API_USERNAME` e `VITE_VOICE_API_PASSWORD` siano configurate correttamente
2. **Controlla il proxy nginx**: Verifica che il proxy `/api/voice` sia configurato correttamente nel container
3. **Verifica i log**: Controlla i log del container per errori di autenticazione
4. **Test dell'API**: Testa l'API vocale direttamente per verificare che sia accessibile

```bash
# Test dell'API vocale
curl -X POST https://paolo-voice.spg0lb.easypanel.host/speak \
  -H "Content-Type: application/json" \
  -H "Authorization: Basic $(echo -n 'username:password' | base64)" \
  -d '{"text":"test","format":"mp3"}'
```

5. **Ricostruisci il container**: Se le variabili sono state aggiunte dopo il primo deploy, ricostruisci il container
6. **Verifica la configurazione nginx**: Assicurati che lo script di avvio generi correttamente l'header Authorization

## Note Importanti

- EasyPanel gestisce automaticamente HTTPS e i certificati SSL
- I log sono disponibili in tempo reale nel pannello
- È possibile configurare backup automatici
- Il scaling orizzontale è supportato
- EasyPanel supporta il rollback automatico in caso di errori

## Costi

I costi dipendono da:
- Numero di istanze
- Risorse CPU/RAM utilizzate
- Traffico di rete
- Storage utilizzato

Consulta la documentazione di EasyPanel per i dettagli sui prezzi.