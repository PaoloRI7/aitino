# AiTino: aggiornamenti da aaPanel

## Flusso di aggiornamento

1. Pubblica le modifiche sul branch `master`.
2. In GitHub Actions attendi che **Publish container image** termini con successo.
3. In aaPanel apri **Docker → Compose → aitino-4c199a → Aggiorna immagine**.
4. Conferma e attendi che il container risulti in esecuzione e healthy.

Non aggiungere nuovi progetti Compose. aaPanel scarica `ghcr.io/paolori7/aitino:latest`
e sostituisce il container dello stesso servizio. Il volume dati resta collegato.

## Registro GHCR privato

Il pacchetto GHCR resta privato. In aaPanel configura un registro:

- Nome: `GHCR AiTino`
- Registro: `ghcr.io`
- Utente: `PaoloRI7`
- Password: personal access token GitHub **classic** con il solo permesso
  `read:packages`.

Conserva il token nel registro di aaPanel, senza inserirlo nel repository,
nel Compose o nel frontend. Alla scadenza del token aggiorna la password del
registro prima del successivo aggiornamento.

GitHub Actions pubblica usando il proprio `GITHUB_TOKEN` con `packages: write`;
non usa il token di sola lettura del server. Ogni build pubblica sia `latest`
sia un tag con il commit completo.

## Configurazione del server

Il progetto esistente si trova in:

`/www/server/panel/data/compose/aitino-4c199a`

Usa il file `docker-compose.yml` del repository come configurazione Compose.
Le variabili runtime si trovano nel file `.env` accanto al Compose. Mantieni
le credenziali esistenti, incluse `ADMIN_TOKEN` e
`SUPABASE_SERVICE_ROLE_KEY`. Permessi consigliati del file: `600`, proprietario
`root`.

Il servizio espone solo `127.0.0.1:3003` sul server; il backend nel container
ascolta sulla porta `3001`. Il proxy aaPanel per
`https://aitino.russolillo.com` inoltra a `http://127.0.0.1:3003`.

Il volume esterno `aitino_aitino-data` contiene SQLite, quote, cache e impostazioni.
Non cancellarlo durante la pulizia dei container. I dati degli account e della
libreria online restano in Supabase.

## Verifiche

- App: https://aitino.russolillo.com/
- Dashboard: https://aitino.russolillo.com/admin
- Stato: https://aitino.russolillo.com/api/health

La dashboard richiede `ADMIN_TOKEN`; la scheda Iscritti richiede la chiave
server Supabase in `SUPABASE_SERVICE_ROLE_KEY`. Queste chiavi non vanno mai
passate come argomenti di build o variabili `VITE_*`.

Le due variabili pubbliche `VITE_AITINO_SUPABASE_URL` e
`VITE_AITINO_SUPABASE_ANON_KEY` sono incorporate nel frontend durante la
build GitHub Actions.

## Pulizia

I vecchi progetti di deploy sono stati rimossi mantenendo il volume esterno.
Per i prossimi rilasci usa sempre **Aggiorna immagine** nello stesso progetto.
Non occorre eseguire build o comandi manuali sul server.
