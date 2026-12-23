# AiTino: Analisi E Refactoring

Data: 23 dicembre 2026. Solo lavoro locale, nessun push o deploy.

## Problemi Del Progetto Originale

1. La copia non era ricostruibile: mancavano `package.json`, configurazione Vite,
   tipi, servizi AI, storage e utility importate dall'app. Era rimasta una build
   compilata, ma non un progetto sorgente avviabile.
2. `App.tsx` accentrava quasi tutta la logica. Il retry automatico richiamava
   nuovamente la stessa operazione dopo ogni errore, senza un tetto globale.
3. Il salvataggio richiedeva pagine caricate anche per una sessione riaperta,
   ma il caricamento dalla libreria azzerava proprio quelle pagine. Le nuove
   sessioni salvavano riferimenti a immagini vuoti e alcuni percorsi di annullamento
   non chiudevano il caricamento.
4. Riassunto, punti chiave e chat usavano HTML non filtrato. Una risposta AI o un
   messaggio utente potevano diventare markup eseguibile.
5. Il quiz mutava oggetti nello stato, incrementava anche dopo tentativi successivi
   e usava timer che leggevano punteggi non aggiornati. Le spiegazioni delle risposte
   corrette sparivano troppo presto.
6. Il minigioco intercettava tastiera, clic e touch dell'intero documento. Il loop
   dipendeva da stato React aggiornato a ogni frame, con velocita dipendente dagli
   FPS, collisioni approssimative e dimensioni minime che potevano superare lo schermo.
7. Il player cancellava la sintesi invece di sospenderla e non aggiornava davvero
   la parola da cui riprendere. Revocava URL ancora utilizzati dalla cache e non
   aveva un ciclo di pulizia coerente.
8. Le vecchie procedure SQL includevano un RPC `SECURITY DEFINER` con ID utente e
   incremento arbitrari, senza verifica del chiamante. Condivisione pubblica e
   politiche di lettura non erano allineate.
9. Docker usava Node 18, Nginx e credenziali voice obsolete. L'HTML includeva
   tracker, Tailwind da CDN, import map, OpenCV globale e logica di cache incoerente.

## Architettura Nuova

La v2 vive in `src/`, con backend in `server/`. I sorgenti vecchi rimangono
disponibili come riferimento e non vengono compilati.

La chiave OpenRouter e letta esclusivamente dal backend. Il browser usa endpoint
same-origin per generazione, chat e audio. Input, lunghezze, tipi delle immagini
e output strutturati vengono verificati. L'app non inserisce HTML AI nel DOM.
Le immagini vengono ridimensionate nel browser e i bitmap sono chiusi dopo l'uso.

Il server conserva un ledger SQLite persistente, adatto a una singola installazione
portfolio. Il volume va mantenuto tra i riavvii. La cache e per utente, dura 24 ore
ed e limitata; contiene materiali generati, comprese eventuali trascrizioni, quindi
va protetta come il database. Le foto originali non vengono memorizzate dal server.
SQLite integrato in Node 24 emette un avviso di API sperimentale: non e un errore
di avvio, ma e un vincolo da considerare negli aggiornamenti futuri.

## OpenRouter Gratuito

Il catalogo e stato interrogato dal servizio pubblico, non assunto da vecchie guide.

Preferenze iniziali per testo: Intellect 4, GLM 5.3, Nemotron 3 Ultra, Gemma 4 31B.
Per foto: Nemotron 3.5 Super VL, Particle 1, Gemma 4 31B e 26B.
Per MP3: Fish Audio S3 Pro e S2.1 Pro Free.

Queste sono preferenze operative configurabili, non una classifica di intelligenza
misurata sul materiale degli studenti. I modelli mancanti vengono esclusi dal
catalogo vivo. Per testo vengono verificati prezzi zero e modalita; per TTS,
che non pubblica prezzi nel catalogo dedicato, vengono accettate solo varianti
esplicitamente `:free` con output MP3. Nessun fallback verso ID a pagamento.

Il budget predefinito e di 45 tentativi nelle ultime 24 ore, 15 al minuto e 12
per utente. E unico per testo, immagini e audio. Le richieste fallite contano.
La finestra scorrevole evita di supporre un orario di reset del provider.
Un massimo di quattro tentativi per operazione, cooldown per modello, cache,
deduplicazione e limite di concorrenza evitano raffiche di retry.

La generazione produce riassunto, flashcard e quiz insieme. Per il testo incollato
non si chiede al modello di ricopiare la fonte: il server conserva quella originale
come contesto. Mappe, memory e minigioco sono locali e non consumano quota.
L'audio non viene generato preventivamente e non impedisce il salvataggio.

Non e possibile promettere disponibilita illimitata: OpenRouter applica limiti
condivisi all'account e i provider possono essere saturi. Altre app sullo stesso
account non sono visibili al ledger locale. Cambiare modello non moltiplica le quote.
La configurazione di esempio lascia un margine rispetto al limite documentato di
50 richieste/giorno senza acquisto di crediti. L'eventuale soglia maggiore richiede
verifica dei requisiti sull'account, non la semplice modifica di una variabile.

## Esperienza Utente

- Nuova home orientata al materiale, con demo immediata senza credenziali.
- Caricamento di testo e fino a quattro foto, anteprime, rimozione e riordino.
- Riassunto leggibile, ascolto, punti chiave e appunti personali.
- Flashcard con autovalutazione; quiz con spiegazione sempre visibile e risultato
  del primo tentativo; ripasso delle domande sbagliate.
- Mappa dei concetti e memory derivati dagli stessi materiali.
- Nuovo minigioco di concentrazione con numeri, touch e tastiera: facoltativo,
  senza controlli globali, indipendente dal tempo di risposta AI.
- Libreria locale o Supabase, ricerca, rinomina, eliminazione con conferma,
  esportazione Markdown e condivisione pubblica esplicita con revoca del link.
- Recupero immediato del materiale dopo refresh; stato degli esercizi mantenuto
  passando da uno strumento all'altro nella stessa sessione.
- Errori comprensibili senza retry automatico; annullamento delle richieste e
  protezione dalle risposte obsolete.

Il vecchio runner e stato sostituito, non semplicemente ridisegnato. Il nuovo
gioco e nativo DOM, senza asset illustrati. L'evidenziatore a trascinamento e stato
sostituito dagli appunti personali; il ritaglio prospettico OpenCV e il vecchio
sistema di stelle non sono nella v2. Foto e quiz non richiedono servizi locali AI.
Queste sono semplificazioni intenzionali, non funzionalita dichiarate come migrate.

## Supabase

CLI ufficiale, `supabase/config.toml` e migrazione fanno parte dello stesso progetto.
La libreria online usa autentica Supabase e RLS: lettura dei propri materiali o di
quelli esplicitamente pubblici, scrittura esclusivamente dei propri. Nessun RPC
privilegiato per modificare il punteggio altrui.

Il vecchio Supabase non e stato contattato o modificato. I nomi di configurazione
nuovi impediscono di riutilizzare involontariamente le credenziali `.env.local`.
Le vecchie sessioni non vengono importate automaticamente.

Qui Docker e assente. La CLI funziona e legge la configurazione, ma lo stack locale,
registrazione reale, email, RLS e condivisione online non sono stati eseguiti.
Per il self-hosting Ubuntu si usera lo stack Docker ufficiale nella fase successiva.
Supabase completo richiede risorse proprie: la guida indica almeno 4 GB RAM,
2 core e 40 GB disco. Integrare nel progetto non significa farlo funzionare
all'interno del solo processo Node.

## Verifica E Limiti

| Controllo | Esito |
| --- | --- |
| Test backend di quote, parsing, fallback, cache, TTS e persistenza | 12 superati |
| Test end-to-end Chrome desktop 1440x1000 e mobile 390x844 | 20 superati |
| TypeScript e build Vite | Superati |
| Audit dipendenze, anche sviluppo | Nessuna vulnerabilita segnalata |
| Browser Chrome DevTools: home, demo, quiz e layout mobile | Verificati |
| Console durante il flusso manuale demo/quiz | Nessun errore o warning applicativo |
| Health API reale senza credenziali | 200, configurazione mancante dichiarata |
| Generazione reale senza chiave | 503, nessun consumo di quota |
| Qualita delle risposte e audio italiano via OpenRouter | Da provare con chiave reale |
| Supabase e build Docker | Non eseguiti: Docker assente |
| GitHub e server Ubuntu | Non pubblicati, come richiesto |

I test AI usano risposte controllate: dimostrano il comportamento dell'app e del
router, non qualita o disponibilita dei modelli reali. Nel browser la demo e
etichettata esplicitamente e la chat non inventa una risposta quando manca l'AI.

La verifica visiva ha esaminato gerarchia e copy, palette, tipografia, spaziatura,
stati dei controlli, navigazione degli strumenti e adattamento mobile. Nessun
concept generato era disponibile, quindi non viene dichiarata una corrispondenza
10/10 a un design approvato. Gli screenshot intermedi sono fuori dal progetto.

I test hanno trovato e corretto il recupero troppo tardivo dopo salvataggio e
l'interferenza delle letture health nel rate limit delle operazioni AI.
Il bundle principale e circa 250 kB, con gioco e strumenti caricati separatamente;
la build storica conteneva un bundle di circa 721 kB. Non e un benchmark dei tempi
di caricamento o dei Core Web Vitals.

## Fonti E Prossimi Passi

- [Limiti OpenRouter](https://openrouter.ai/docs/api_reference/limits)
- [Varianti gratuite e fallback](https://openrouter.ai/docs/guides/routing/model-variants/free)
- [Catalogo modelli](https://openrouter.ai/api/v1/models)
- [Catalogo TTS](https://openrouter.ai/api/v1/audio/speech/models)
- [API TTS](https://openrouter.ai/docs/guides/overview/multimodal/tts)
- [Supabase self-hosted Docker](https://supabase.com/docs/guides/self-hosting/docker)

Prima della pubblicazione: configurare una chiave OpenRouter dedicata, verificare
una generazione testo, una da foto e un MP3 italiano; avviare Supabase con Docker
e provare due account per verificare RLS e revoca dei link. Poi preparare Compose,
TLS, SMTP, backup, volumi e proxy AaPanel, e solo dopo procedere con GitHub.
