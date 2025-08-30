# Database Setup per Aitino App

Questa cartella contiene gli script SQL necessari per configurare il database Supabase per l'applicazione Aitino.

## Prerequisiti

1. Account Supabase attivo
2. Progetto Supabase creato
3. Accesso al SQL Editor di Supabase

## Configurazione del Database

### 1. Eseguire lo Schema SQL

1. Accedi al tuo progetto Supabase
2. Vai alla sezione **SQL Editor**
3. Crea una nuova query
4. Copia e incolla il contenuto del file `schema.sql`
5. Esegui la query cliccando su **Run**

### 2. Configurare lo Storage (Opzionale)

Se vuoi utilizzare Supabase Storage per le immagini delle pagine:

1. Vai alla sezione **Storage** in Supabase
2. Crea un nuovo bucket chiamato `page-images`
3. Imposta il bucket come pubblico se necessario
4. Esegui le policy di storage commentate nel file `schema.sql`

### 3. Verificare la Configurazione

Dopo aver eseguito lo schema, dovresti vedere:

- ✅ Tabella `study_sessions` creata
- ✅ Tabella `user_profiles` creata (necessaria per il sistema stelle)
- ✅ Indici per le performance
- ✅ Row Level Security (RLS) abilitata
- ✅ Policy di sicurezza configurate
- ✅ Trigger per la creazione automatica dei profili utente
- ✅ Funzioni RPC per la gestione delle stelle

### 4. Testare la Connessione

1. Assicurati che le credenziali in `supabaseClient.ts` siano corrette
2. Riavvia l'applicazione
3. Prova a salvare una sessione di studio

## Struttura delle Tabelle

### `study_sessions`

| Campo | Tipo | Descrizione |
|-------|------|-------------|
| `id` | UUID | Chiave primaria (auto-generata) |
| `user_id` | UUID | ID dell'utente (riferimento a auth.users) |
| `title` | TEXT | Titolo della sessione |
| `created_at` | TIMESTAMP | Data di creazione (auto-generata) |
| `pages` | JSONB | Array delle pagine elaborate |
| `content` | JSONB | Contenuto di studio (riassunto, flashcard, quiz) |
| `is_public` | BOOLEAN | Se la sessione è pubblica (default: false) |

### `user_profiles`

| Campo | Tipo | Descrizione |
|-------|------|-------------|
| `id` | UUID | Chiave primaria (auto-generata) |
| `user_id` | UUID | ID dell'utente (riferimento a auth.users, UNIQUE) |
| `stars` | INTEGER | Numero di stelle guadagnate (default: 0) |
| `created_at` | TIMESTAMP | Data di creazione (auto-generata) |
| `updated_at` | TIMESTAMP | Data ultimo aggiornamento (auto-aggiornata) |

## Sicurezza

La tabella utilizza Row Level Security (RLS) per garantire che:

- Gli utenti possano vedere solo le proprie sessioni
- Gli utenti possano modificare solo le proprie sessioni
- Gli utenti possano eliminare solo le proprie sessioni

## Troubleshooting

### Errore 500 durante la registrazione: "relation 'user_profiles' does not exist" o "permission denied"
**Cause possibili**:
- La tabella `user_profiles` non è stata creata nel database Supabase
- Le funzioni trigger non hanno la clausola `SECURITY DEFINER` (privilegi insufficienti)
- Le policy RLS bloccano l'inserimento durante la registrazione

**Soluzione**:
1. Accedi al SQL Editor di Supabase
2. Esegui lo schema SQL aggiornato (`schema.sql`) che include `SECURITY DEFINER`
3. Verifica che la tabella `user_profiles` sia stata creata
4. Controlla che i trigger e le funzioni abbiano i privilegi corretti
5. Verifica che le policy RLS permettano l'inserimento automatico

### Errore: "relation does not exist"
- Verifica che lo schema SQL sia stato eseguito correttamente
- Controlla che le tabelle `study_sessions` e `user_profiles` esistano nella sezione **Table Editor**

### Errore: "RLS policy violation"
- Verifica che l'utente sia autenticato
- Controlla che le policy RLS siano configurate correttamente

### Errore di connessione
- Verifica le credenziali in `supabaseClient.ts`
- Controlla che l'URL e la chiave API siano corretti
- Assicurati che il progetto Supabase sia attivo

## Note

- Le policy RLS garantiscono la sicurezza dei dati
- Gli indici migliorano le performance delle query
- Il campo `pages` e `content` utilizzano JSONB per flessibilità
- L'estensione UUID è necessaria per la generazione automatica degli ID