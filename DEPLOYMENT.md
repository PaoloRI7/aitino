# Deployment su aaPanel (Docker)

Guida per pubblicare **AiTino** su `https://aitino.russolillo.com` usando un
server con **aaPanel + Docker**. Non serve installare nulla sul tuo PC: il build
avviene su GitHub Actions e il server si limita a scaricare l'immagine già pronta.

## Come funziona

```
GitHub (push su master)
   └─> GitHub Actions: build immagine Docker (con le variabili VITE_* "cotte")
          └─> pubblica su GitHub Container Registry (ghcr.io)
                 └─> aaPanel Docker Compose: scarica l'immagine e la avvia
                        └─> porta 3001 ──> reverse proxy aaPanel ──> HTTPS su aitino.russolillo.com
```

Nel container gira **Node sulla porta 3001** (serve sia il frontend `dist/` che
le API `/api/*`). Non c'è nginx dentro il container: il proxy è gestito da aaPanel.

## Prerequisiti

1. Repository GitHub con il codice (il repo ufficiale, senza `.env`: è in `.gitignore`).
2. Su aaPanel: modulo **Docker** installato (App Store → Docker).
3. Dominio `aitino.russolillo.com` con il record DNS che punta all'IP del server.

---

## Passo 1 — Push su GitHub

```bash
git add .
git commit -m "chore: prepara il deploy (immagine GHCR + compose aaPanel)"
git push origin master
```

Il push fa partire automaticamente il workflow [.github/workflows/publish.yml](file:///c:/Users/pc/Dropbox/Condivisione%20File/aitino/.github/workflows/publish.yml).

## Passo 2 — Variabili di build su GitHub

Le due variabili `VITE_*` vengono **incorporate nel bundle JS al momento del
build** (il browser le legge dal frontend, non dal container). Vanno quindi
definite su GitHub, non (solo) sul server.

GitHub → repo → **Settings → Secrets and variables → Actions → Variables** → *New repository variable*:

| Variabile | Valore |
| --- | --- |
| `VITE_AITINO_SUPABASE_URL` | `https://gelioekyhrvtarksqnws.supabase.co` |
| `VITE_AITINO_SUPABASE_ANON_KEY` | la anon key del progetto Supabase `aitino` |

> La anon key è **pubblica** per design (finisce comunque nel frontend): va bene
> come *Variable*, non serve un *Secret*.

## Passo 3 — Verifica la build su GHCR

1. GitHub → tab **Actions**: il workflow *Publish container image* deve diventare verde.
2. Viene pubblicata l'immagine `ghcr.io/OWNER/aitino:latest` (sostituisci `OWNER`
   con il tuo utente GitHub, **tutto minuscolo**).
3. GitHub → profilo → **Packages**: apri il pacchetto `aitino` → *Package settings*
   → **Visibility: Public** (così aaPanel può scaricarlo senza login).
   In alternativa lascialo privato e accedi a GHCR dal server con un Personal Access Token.

## Passo 4 — Avvia il container su aaPanel

1. Sul server crea una cartella (es. `/www/wwwroot/aitino`) e copiaci due file:
   - [docker-compose.yml](file:///c:/Users/pc/Dropbox/Condivisione%20File/aitino/docker-compose.yml) → sostituisci `OWNER` con il tuo utente GitHub in minuscolo.
   - un file `.env` con le variabili **runtime** qui sotto.

2. Contenuto del `.env` sul server (variabili runtime):

```dotenv
NODE_ENV=production
PORT=3001
APP_ORIGINS=https://aitino.russolillo.com

OPENROUTER_API_KEY=la_tua_chiave_openrouter
SUPABASE_URL=https://gelioekyhrvtarksqnws.supabase.co
SUPABASE_ANON_KEY=la_anon_key_del_progetto_aitino

AI_DAILY_LIMIT=45
AI_MINUTE_LIMIT=15
AI_USER_DAILY_LIMIT=12
AI_MAX_ATTEMPTS=2
AI_ALLOW_GUEST=false
```

3. aaPanel → **Docker → Compose → Add Compose**: incolla il contenuto di
   `docker-compose.yml` (oppure carica i file e usa *Compose from path*), poi **Deploy**.
   In alternativa: aaPanel → **Docker → Container → Add**, immagine
   `ghcr.io/OWNER/aitino:latest`, porta host `3001`, e incolla le variabili del `.env`.

4. Verifica che il container sia **Up** e che l'healthcheck sia *healthy*.

## Passo 5 — Dominio e HTTPS

1. aaPanel → **Website → Add site**: dominio `aitino.russolillo.com`.
2. Sempre nella configurazione del sito → **Reverse Proxy**:
   - Target URL: `http://127.0.0.1:3001`
   - Invia l'header `Host` originale.
3. Nella stessa pagina → **SSL → Let's Encrypt**: richiedi il certificato e attiva
   *Force HTTPS*.

> In alternativa, se la tua versione di aaPanel lo consente, imposta direttamente
> il dominio sul container/compose e lascia che aaPanel gestisca proxy e SSL.

## Passo 6 — Verifica finale

Apri nel browser:

```
https://aitino.russolillo.com/api/health
```

Deve restituire un JSON con `"authConfigured":true` e `"aiConfigured":true`.
Poi apri `https://aitino.russolillo.com` e prova registrazione + login.

---

## Aggiornare l'app

1. Modifica il codice e fai `git push` su `master`.
2. Attendi che il workflow su GitHub Actions diventi verde.
3. In aaPanel → Docker → Compose → **Pull & Recreate** (o **Update**) del progetto.
   Il container riparte con l'immagine nuova.

Non serve nessun build sul server.

## Variabili d'ambiente di riferimento

**Build-time (GitHub → Actions → Variables)** — cotte nel frontend:

| Variabile | Note |
| --- | --- |
| `VITE_AITINO_SUPABASE_URL` | URL del progetto Supabase |
| `VITE_AITINO_SUPABASE_ANON_KEY` | anon key (pubblica) |

**Runtime (sul server, nel `.env` / aaPanel)** — lette dal server Node:

| Variabile | Note |
| --- | --- |
| `PORT` | `3001` |
| `APP_ORIGINS` | **deve includere** `https://aitino.russolillo.com`, altrimenti CORS blocca le API |
| `OPENROUTER_API_KEY` | chiave server-side, **mai** con prefisso `VITE_` |
| `SUPABASE_URL` | URL del progetto Supabase |
| `SUPABASE_ANON_KEY` | anon key (usata per validare i token di sessione) |
| `AI_DAILY_LIMIT` / `AI_MINUTE_LIMIT` / `AI_USER_DAILY_LIMIT` / `AI_MAX_ATTEMPTS` / `AI_ALLOW_GUEST` | quote |
| `OPENROUTER_*_MODELS` / `OPENROUTER_SPEECH_VOICE` | opzionali (esistono i default) |

## Note importanti

- **Conferma email Supabase**: disattivala in *Authentication → Email → Confirm email*
  (OFF) se vuoi che gli utenti entrino subito dopo la registrazione.
- **Quota**: il rate-limit usa un SQLite locale in `.data/`, montato su volume Docker
  (`aitino-data`) così sopravvive ai riavvii. Le sessioni di studio sono su Supabase cloud.
- **Segreti**: `.env` è in `.gitignore` e in `.dockerignore` — non finisce mai nel repo né nell'immagine.

## Risoluzione problemi

| Sintomo | Causa probabile | Soluzione |
| --- | --- | --- |
| UI carica ma le API danno errore CORS | `APP_ORIGINS` non contiene il dominio | aggiungi `https://aitino.russolillo.com` e riavvia il container |
| `aiConfigured:false` in `/api/health` | `OPENROUTER_API_KEY` mancante/vuota | valorizzala nel `.env` del server |
| `authConfigured:false` | `SUPABASE_URL`/`SUPABASE_ANON_KEY` mancanti | valorizzale nel `.env` del server |
| Gli utenti non riescono ad accedere dopo la registrazione | conferma email attiva su Supabase | disattivala in Authentication → Email |
| aaPanel non scarica l'immagine | pacchetto GHCR privato | rendilo Public oppure configura il login GHCR sul server |
| Il container riparte in loop | errore di avvio/config | controlla i log del container in aaPanel |
