# AiTino

Compagno di studio per trasformare appunti e foto in riassunti, flashcard e quiz.
Include tutor AI, ascolto del riassunto, minigioco e libreria.
Interfaccia React, backend Node e Supabase.

## Avvio

Richiede Node 24 o successivo.

```powershell
npm install
npm run dev
```

Apri http://127.0.0.1:5173. Senza credenziali puoi usare la demo, il gioco,
tutti gli esercizi locali e la libreria del browser. Le risposte AI non vengono
simulate: le funzioni che richiedono una chiave indicano che manca.

Per attivare OpenRouter, crea `.env` sulla base di `.env.example` e inserisci
`OPENROUTER_API_KEY`. Non usare mai `VITE_` per quella chiave. Riavvia il backend.
Usa i nomi `VITE_AITINO_*` documentati in `.env.example` per il client Supabase.

## Supabase Integrato

Richiede Docker Desktop su Windows oppure Docker Engine e Compose su Linux.
La CLI ufficiale e una dipendenza del progetto; configurazione e migrazioni
sono nella cartella `supabase/`.

```powershell
npm run db:start
npm run db:status
```

Il primo avvio applica le migrazioni. I comandi non cancellano dati esistenti.
Per successive migrazioni usa `npm run db:migrate`, non `supabase db reset`.
Da `db:status` recupera la chiave pubblica anon e imposta in `.env`:

```dotenv
SUPABASE_URL=http://127.0.0.1:54321
SUPABASE_ANON_KEY=<chiave anon locale>
VITE_AITINO_SUPABASE_URL=http://127.0.0.1:54321
VITE_AITINO_SUPABASE_ANON_KEY=<stessa chiave anon>
```

Riavvia `npm run dev`. Studio e su http://127.0.0.1:54323, la casella di posta
di sviluppo per confermare gli account e sulla porta 54324.
`npm run db:stop` ferma lo stack senza richiedere una cancellazione dei volumi.
La libreria del browser e quella dell'account sono separate: salva un materiale
aperto dopo l'accesso per copiarlo online.

Questa integrazione CLI serve allo sviluppo locale. In produzione usa
un progetto Supabase gestito o un'installazione self-hosted dedicata;
non usare `supabase start` come installazione di produzione.

## OpenRouter E Budget

- Per impostazione predefinita solo varianti `:free`. I modelli a pagamento
  vanno abilitati esplicitamente dalla dashboard.
- Ordine configurabile per testo, immagini, chat e TTS.
- Quattro tentativi per operazione di default; nessun retry automatico nel browser.
- Budget unico persistente di 45 tentativi ogni 24 ore scorrevoli, 15/minuto e
  quote per ruolo. I tentativi falliti consumano budget.
- Cache per utente, deduplicazione e due operazioni simultanee al massimo.
- Un'unica generazione crea riassunto, flashcard e quiz.
- Audio creato su richiesta, via endpoint TTS OpenRouter; voce browser sempre
  selezionabile, senza file MP3 e senza consumo di quote AI.

Le quote OpenRouter sono condivise tra modelli. Cambiare modello non aggira il
limite dell'account. Il budget locale non conosce richieste effettuate con altre
app o chiavi dello stesso account, ne garantisce disponibilita dei provider.
Usa un account dedicato o lascia un margine piu ampio. Il limite superiore di
1000/giorno richiede i requisiti dell'account descritti nella documentazione
OpenRouter: non alzare la configurazione senza averli verificati.

Il TTS richiede modelli con output MP3. I modelli che pubblicano solo PCM sono esclusi.
Una voce non pubblicata dal provider puo richiedere `OPENROUTER_SPEECH_VOICE`.
L'italiano e la qualita audio vanno verificati con una chiave reale.

## Verifica

```powershell
npm test
npm run test:e2e
npm run build
npm audit
```

I test browser usano Chrome installato, su desktop e mobile. I test del backend
coprono quote, fallback, cache e parsing; quelli browser coprono recupero da
errori, limiti di caricamento, tutor e gestione della scheda Iscritti.
Per servire la build localmente: `npm run build`, poi `npm start` sulla porta 3001.

## Gestione degli errori

| Caso | Cosa fa AiTino |
| --- | --- |
| Sessione assente o scaduta (`401`) | Chiede di accedere senza reinviare automaticamente le pagine. |
| Pagine oltre il piano o immagini troppo grandi (`400` / `413`) | Mantiene le pagine; occorre rimuoverne alcune o usare immagini più piccole. |
| Quota esaurita (`429`) | Mostra quando riprovare, in base a `Retry-After` se presente. |
| Provider indisponibile (`503`) | Il server prova i modelli configurati quando opportuno; esauriti i tentativi, l'utente può riprovare manualmente. |
| Domanda al tutor non riuscita | Mantiene la domanda per un nuovo invio. |
| Elenco iscritti non disponibile | Mostra l'errore e lascia riprovare con **Aggiorna**; senza chiave di servizio mostra un avviso. |

## Struttura E Stato

- `App.tsx`, `components/`, `services/`: applicazione React e client API.
- `server/`: API same-origin e instradamento OpenRouter.
- `supabase/`: configurazione locale e schema con RLS.
- `.data/`: ledger e cache SQLite, ignorati da Git; mantenere un volume persistente.
- `tests/`: test browser ripetibili.

Il Dockerfile e stato aggiornato a Node 24 con chiave AI solo a runtime e utente
non root. Per pubblicare l'app (aaPanel + Docker, immagine buildata su GitHub
Actions) segui [DEPLOYMENT.md](DEPLOYMENT.md).

Le impostazioni di prompt, modelli e quote si gestiscono dalla dashboard.
Per configurare l'accesso amministrativo e la scheda Iscritti, vedi [DEPLOYMENT.md](DEPLOYMENT.md).
