# Correzione Errore 500 - Registrazione Utente

## Problema Identificato

L'errore 500 durante la registrazione può essere causato da diversi problemi di configurazione Supabase:

1. **Tabella mancante**: La tabella `user_profiles` non esiste nel database
2. **Privilegi insufficienti**: Le funzioni trigger non hanno la clausola `SECURITY DEFINER`
3. **Policy RLS**: Le policy di Row Level Security potrebbero bloccare l'inserimento

**Errori specifici dai log**:
```
ERROR: relation "user_profiles" does not exist (SQLSTATE 42P01)
ERROR: permission denied for table user_profiles (SQLSTATE 42501)
```

## Soluzione

### 1. Accedi al tuo progetto Supabase

1. Vai su [https://supabase.com](https://supabase.com)
2. Accedi al tuo account
3. Seleziona il progetto `service.aitino.it`

### 2. Esegui lo schema SQL aggiornato

**Opzione A - Schema completo (raccomandato per nuovi progetti)**:
1. Vai alla sezione **SQL Editor** nel pannello di sinistra
2. Clicca su **New Query**
3. Copia e incolla tutto il contenuto del file `database/schema.sql` aggiornato
4. Clicca su **Run** per eseguire lo script

**Opzione B - Solo correzione privilegi (se la tabella esiste già)**:
1. Vai alla sezione **SQL Editor** nel pannello di sinistra
2. Clicca su **New Query**
3. Copia e incolla il contenuto del file `database/fix_trigger_privileges.sql`
4. Clicca su **Run** per eseguire lo script di correzione

**Opzione C - Diagnostica avanzata (se il problema persiste)**:
1. Esegui prima `database/diagnostic_check.sql` per identificare il problema specifico
2. Poi esegui uno degli script di correzione appropriati:
   - `database/recreate_trigger.sql` per problemi con il trigger
   - `database/fix_common_issues.sql` per problemi con enum, constraint o permessi

### 3. Verifica la creazione delle tabelle

1. Vai alla sezione **Table Editor**
2. Verifica che esistano le seguenti tabelle:
   - ✅ `study_sessions`
   - ✅ `user_profiles` (questa era mancante)

### 4. Verifica i trigger e le funzioni

1. Nella sezione **SQL Editor**, esegui questa query per verificare:
   ```sql
   SELECT routine_name, routine_type 
   FROM information_schema.routines 
   WHERE routine_schema = 'public' 
   AND routine_name IN ('create_user_profile', 'increment_user_stars', 'update_updated_at_column');
   ```

2. Dovresti vedere:
   - `create_user_profile` (FUNCTION)
   - `increment_user_stars` (FUNCTION) 
   - `update_updated_at_column` (FUNCTION)

### 5. Testa la registrazione

1. Torna all'applicazione
2. Prova a registrare un nuovo utente
3. La registrazione dovrebbe ora funzionare correttamente

## Cosa è stato aggiunto/corretto

Lo schema aggiornato include:

- **Tabella `user_profiles`**: Per gestire le stelle degli utenti
- **Trigger automatico**: Crea automaticamente un profilo quando un utente si registra
- **Funzioni con `SECURITY DEFINER`**: Le funzioni trigger ora hanno i privilegi necessari
- **Funzioni RPC**: Per incrementare le stelle in modo atomico
- **Policy RLS**: Per la sicurezza dei dati
- **Campo `is_public`**: Aggiunto alla tabella `study_sessions`

### Correzione Critica: SECURITY DEFINER

Le funzioni trigger `create_user_profile()` e `update_updated_at_column()` ora includono la clausola `SECURITY DEFINER`, che è essenziale per:
- Permettere al trigger di inserire dati nella tabella `user_profiles` durante la registrazione
- Evitare errori di "permission denied" quando il trigger viene eseguito
- Garantire che le funzioni abbiano i privilegi del proprietario (non dell'utente che si registra)

## Note Importanti

- ⚠️ **Backup**: Prima di eseguire lo script, considera di fare un backup del database
- ✅ **Sicurezza**: Tutte le tabelle utilizzano Row Level Security (RLS)
- 🔄 **Compatibilità**: Lo script è progettato per essere eseguito su database esistenti senza perdere dati

## Se il problema persiste

### Passo 1: Diagnostica avanzata

1. **Esegui lo script diagnostico**:
   - Nel SQL Editor di Supabase, esegui il contenuto del file `database/diagnostic_check.sql`
   - Questo script verificherà tabelle, funzioni, trigger, policy RLS e permessi
   - Analizza i risultati per identificare cosa manca o è configurato male

2. **Controlla i log di Supabase**:
   - Vai su **Logs** > **Auth** nel dashboard
   - Cerca errori recenti con status 500
   - Controlla il campo `event_message` per dettagli specifici dell'errore database

### Passo 2: Risoluzione problemi specifici

**Se il trigger è corrotto o mancante**:
1. Esegui il file `database/recreate_trigger.sql` per ricreare completamente il trigger
2. Questo script include gestione errori migliorata e logging dettagliato

**Se ci sono problemi di permessi**:
1. Verifica che la funzione `create_user_profile` abbia `SECURITY DEFINER`
2. Controlla che le policy RLS permettano l'inserimento automatico

**Se la tabella user_profiles è corrotta**:
1. Esegui lo schema completo (`database/schema.sql`) per ricreare tutto
2. Questo resetterà tabelle, funzioni, trigger e policy

### Passo 3: Verifica finale

1. Testa la registrazione di un nuovo utente
2. Se l'errore persiste, controlla nuovamente i log per il nuovo messaggio di errore
3. Verifica che le variabili d'ambiente siano configurate correttamente