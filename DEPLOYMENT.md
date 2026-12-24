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
2. Viene pubblicata l'immagine `ghcr.io/paolori7/aitino:latest`.
3. GitHub → profilo → **Packages**: apri il pacchetto `aitino` → *Package settings*
   → **Visibility: Public** (così aaPanel può scaricarlo senza login).
   In alternativa lascialo privato e accedi a GHCR dal server con un Personal Access Token.

## Passo 4 — Avvia il container su aaPanel

1. Sul server crea una cartella (es. `/www/wwwroot/aitino`) e copiaci due file:
   - [docker-compose.yml](file:///c:/Users/pc/Dropbox/Condivisione%20File/aitino/docker-compose.yml)
   - un file `.env` con le variabili **runtime** qui sotto.

2. Contenuto del `.env` sul server (variabili runtime):

```dotenv
NODE_ENV=production
PORT=3001
APP_ORIGINS=https://aitino.russolillo.com

OPENROUTER_API_KEY=la_tua_chiave_openrouter
SUPABASE_URL=https://gelioekyhrvtarksqnws.supabase.co
SUPABASE_ANON_KEY=la_anon_key_del_progetto_aitino
# Server only: sblocca la scheda "Iscritti" della dashboard (elenco utenti e
# ruolo). Senza questa chiave la scheda mostra un avviso. Non metterla nel frontend.
SUPABASE_SERVICE_ROLE_KEY=la_service_role_key_del_progetto_aitino

AI_DAILY_LIMIT=45
AI_MINUTE_LIMIT=15
AI_USER_DAILY_LIMIT=12
AI_MAX_ATTEMPTS=4
AI_ALLOW_GUEST=false

# Attiva la dashboard impostazioni (modelli per fase, modelli a pagamento, limiti).
# Minimo 8 caratteri. Lascia vuoto per disattivarla.
ADMIN_TOKEN=cambia-questa-stringa
```

3. aaPanel → **Docker → Compose → Add Compose**: incolla il contenuto di
   `docker-compose.yml` (oppure carica i file e usa *Compose from path*), poi **Deploy**.
   In alternativa: aaPanel → **Docker → Container → Add**, immagine
   `ghcr.io/paolori7/aitino:latest`, porta host `3001`, e incolla le variabili del `.env`.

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
| `SUPABASE_SERVICE_ROLE_KEY` | **server only**: abilita la scheda **Iscritti** (elenco utenti e assegnazione ruolo). Vuoto = scheda disattivata |
| `AI_DAILY_LIMIT` / `AI_MINUTE_LIMIT` / `AI_USER_DAILY_LIMIT` / `AI_MAX_ATTEMPTS` / `AI_ALLOW_GUEST` | quote |
| `OPENROUTER_*_MODELS` / `OPENROUTER_SPEECH_VOICE` | opzionali (esistono i default) |
| `ADMIN_TOKEN` | sblocca la dashboard impostazioni (raggiungibile su `/admin`); vuoto = disattivata. Min 8 caratteri |

## Dashboard impostazioni

La dashboard è protetta da `ADMIN_TOKEN` (inserito una volta e conservato in
`sessionStorage`) e **non è collegata dai menu dell'utente**: si apre solo
dall'URL dedicato `https://<tuo-dominio>/admin`. Ha due schede:
**Impostazioni** e **Iscritti**.

### Scheda Impostazioni

Senza toccare il `.env`, puoi:

- scegliere quali modelli OpenRouter usare per ogni fase (**visione/OCR**, **testo**,
  **chat**, **voce/TTS**) e riordinarli (l'ordine è la sequenza dei tentativi);
- attivare i **modelli a pagamento** per evitare i limiti dei pool gratuiti condivisi
  (finché l'interruttore è spento AiTino non spende mai credito);
- modificare i **prompt** del tutor (**studio** e **chat**). Nel prompt di studio i
  segnaposto `{{quiz}}`, `{{flashcards}}` e `{{keyPoints}}` vengono sostituiti con i
  conteggi configurati;
- impostare il **numero di domande del quiz**, di **flashcard** e di **punti chiave**
  generati;
- definire i **piani/ruoli** (**Gratuito**, **Premium**): **pagine massime per
  caricamento** e **richieste AI al giorno per utente**;
- regolare **tentativi per richiesta** e i tre **limiti** globali (giornaliero, al minuto, per utente);
- vedere la **quota** residua e ripristinare i valori predefiniti.

Le modifiche sono salvate su SQLite e diventano attive subito, senza riavvio.
Nel `.env` restano ammessi solo ID `:free`: i modelli a pagamento si scelgono qui.

### Scheda Iscritti

Richiede `SUPABASE_SERVICE_ROLE_KEY` sul server (vedi `.env.example`). Mostra
l'elenco degli iscritti (email, data di registrazione, ultimo accesso, stato di
conferma) e consente di **assegnare il ruolo** (Gratuito/Premium). Il ruolo è
scritto nei **metadati applicativi** di Supabase (`app_metadata.role`), quindi
l'utente non può autoassegnarselo. Il ruolo determina il limite di pagine e la
quota giornaliera visti dall'app. Senza la service role key la scheda avvisa e
l'API risponde `503 ADMIN_USERS_UNAVAILABLE`.

> Dopo aver cambiato ruolo a un utente, l'app aggiorna il limite di pagine alla
> successiva apertura/refresh (la lettura avviene da `GET /api/me`).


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
| La scheda **Iscritti** mostra un avviso / risponde `ADMIN_USERS_UNAVAILABLE` | manca `SUPABASE_SERVICE_ROLE_KEY` | valorizzala nel `.env` del server e riavvia il container |
| Gli utenti non riescono ad accedere dopo la registrazione | conferma email attiva su Supabase | disattivala in Authentication → Email |
| aaPanel non scarica l'immagine | pacchetto GHCR privato | rendilo Public oppure configura il login GHCR sul server |
| Il container riparte in loop | errore di avvio/config | controlla i log del container in aaPanel |
