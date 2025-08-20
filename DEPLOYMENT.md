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
```

**IMPORTANTE**: Su EasyPanel, devi configurare queste variabili in due posti:
1. **Build Args**: Nella sezione "Build Arguments" durante la creazione del servizio
2. **Environment Variables**: Nella sezione "Environment Variables" (opzionale per il runtime)

Le variabili VITE_ sono necessarie durante il build per essere incorporate nell'applicazione.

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