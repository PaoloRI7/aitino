-- Script per risolvere problemi comuni che causano errore 500 durante la registrazione
-- Eseguire questo script se gli altri non hanno risolto il problema

-- 1. Verificare e correggere eventuali enum problematici
-- (Alcuni progetti potrebbero avere enum user_role che causano problemi)
DO $$
BEGIN
    -- Controllare se esiste un enum user_role problematico
    IF EXISTS (SELECT 1 FROM pg_type WHERE typname = 'user_role') THEN
        RAISE NOTICE 'Found user_role enum, checking for issues...';
        
        -- Se la tabella user_profiles ha una colonna role con enum
        IF EXISTS (
            SELECT 1 FROM information_schema.columns 
            WHERE table_name = 'user_profiles' 
            AND column_name = 'role'
            AND table_schema = 'public'
        ) THEN
            RAISE NOTICE 'Found role column in user_profiles with enum';
            -- Impostare un valore di default per evitare errori di enum vuoto
            ALTER TABLE user_profiles ALTER COLUMN role SET DEFAULT 'owner';
        END IF;
    END IF;
END $$;

-- 2. Rimuovere eventuali constraint problematiche tra auth.users e altre tabelle
-- Questo può causare errori durante l'inserimento di nuovi utenti
DO $$
DECLARE
    constraint_record RECORD;
BEGIN
    -- Trovare tutte le foreign key che puntano a auth.users
    FOR constraint_record IN
        SELECT 
            tc.constraint_name,
            tc.table_name,
            tc.table_schema
        FROM information_schema.table_constraints AS tc
        JOIN information_schema.constraint_column_usage AS ccu
            ON ccu.constraint_name = tc.constraint_name
        WHERE tc.constraint_type = 'FOREIGN KEY'
        AND ccu.table_name = 'users'
        AND ccu.table_schema = 'auth'
        AND tc.table_schema = 'public'
        AND tc.table_name != 'user_profiles'  -- Escludere user_profiles che è OK
    LOOP
        RAISE NOTICE 'Found potentially problematic foreign key: %.% constraint %', 
            constraint_record.table_schema, constraint_record.table_name, constraint_record.constraint_name;
        
        -- Commentare la riga seguente se si vuole solo vedere le constraint senza rimuoverle
        -- EXECUTE format('ALTER TABLE %I.%I DROP CONSTRAINT %I', 
        --     constraint_record.table_schema, constraint_record.table_name, constraint_record.constraint_name);
    END LOOP;
END $$;

-- 3. Verificare e correggere i permessi sulla tabella auth.users
-- Assicurarsi che supabase_auth_admin abbia i permessi necessari
DO $$
BEGIN
    -- Verificare ownership della tabella auth.users
    IF NOT EXISTS (
        SELECT 1 FROM pg_tables 
        WHERE schemaname = 'auth' 
        AND tablename = 'users' 
        AND tableowner = 'supabase_auth_admin'
    ) THEN
        RAISE NOTICE 'WARNING: auth.users table is not owned by supabase_auth_admin';
        RAISE NOTICE 'This could cause permission issues during user registration';
        RAISE NOTICE 'Contact Supabase support if this is the case';
    ELSE
        RAISE NOTICE 'auth.users ownership is correct';
    END IF;
END $$;

-- 4. Verificare che non ci siano trigger aggiuntivi problematici su auth.users
SELECT 
    'Trigger su auth.users (dovrebbe esserci solo create_profile_on_signup):' as info,
    trigger_name,
    action_timing,
    event_manipulation,
    action_statement
FROM information_schema.triggers 
WHERE event_object_table = 'users' 
AND event_object_schema = 'auth';

-- 5. Test di inserimento sicuro nella tabella user_profiles
-- Questo testerà se ci sono problemi di base con la tabella
DO $$
DECLARE
    test_uuid UUID := gen_random_uuid();
BEGIN
    -- Tentare un inserimento di test
    BEGIN
        INSERT INTO user_profiles (id, user_id, stars) 
        VALUES (gen_random_uuid(), test_uuid, 0);
        
        RAISE NOTICE 'Test insert successful - user_profiles table is working';
        
        -- Pulire il test
        DELETE FROM user_profiles WHERE user_id = test_uuid;
        
    EXCEPTION
        WHEN OTHERS THEN
            RAISE NOTICE 'Test insert failed: % - %', SQLSTATE, SQLERRM;
            RAISE NOTICE 'This indicates a problem with the user_profiles table structure';
    END;
END $$;

-- 6. Verificare la configurazione RLS
SELECT 
    'Configurazione RLS:' as info,
    schemaname,
    tablename,
    rowsecurity as rls_enabled,
    forcerowsecurity as force_rls
FROM pg_tables 
WHERE tablename = 'user_profiles'
AND schemaname = 'public';

-- 7. Controllare se ci sono policy RLS che potrebbero bloccare l'inserimento
SELECT 
    'Policy RLS che potrebbero causare problemi:' as info,
    policyname,
    cmd as command_type,
    permissive,
    qual as using_expression,
    with_check as with_check_expression
FROM pg_policies 
WHERE tablename = 'user_profiles'
AND schemaname = 'public';

-- 8. Suggerimenti finali
SELECT 'Script completato. Se il problema persiste:' as final_suggestions
UNION ALL
SELECT '1. Controlla i log di Supabase per errori specifici'
UNION ALL
SELECT '2. Verifica che le variabili d''ambiente siano corrette'
UNION ALL
SELECT '3. Prova a ricreare completamente il database con schema.sql'
UNION ALL
SELECT '4. Contatta il supporto Supabase se il problema persiste';