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
- ✅ Indici per le performance
- ✅ Row Level Security (RLS) abilitata
- ✅ Policy di sicurezza configurate

### 4. Testare la Connessione

1. Assicurati che le credenziali in `supabaseClient.ts` siano corrette
2. Riavvia l'applicazione
3. Prova a salvare una sessione di studio

## Struttura della Tabella

### `study_sessions`

| Campo | Tipo | Descrizione |
|-------|------|-------------|
| `id` | UUID | Chiave primaria (auto-generata) |
| `user_id` | UUID | ID dell'utente (riferimento a auth.users) |
| `title` | TEXT | Titolo della sessione |
| `created_at` | TIMESTAMP | Data di creazione (auto-generata) |
| `pages` | JSONB | Array delle pagine elaborate |
| `content` | JSONB | Contenuto di studio (riassunto, flashcard, quiz) |

## Sicurezza

La tabella utilizza Row Level Security (RLS) per garantire che:

- Gli utenti possano vedere solo le proprie sessioni
- Gli utenti possano modificare solo le proprie sessioni
- Gli utenti possano eliminare solo le proprie sessioni

## Troubleshooting

### Errore: "relation does not exist"
- Verifica che lo schema SQL sia stato eseguito correttamente
- Controlla che la tabella `study_sessions` esista nella sezione **Table Editor**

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