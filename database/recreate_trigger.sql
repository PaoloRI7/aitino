-- Script per ricreare completamente il trigger di registrazione utente
-- Eseguire questo script se il diagnostic_check.sql rivela problemi con il trigger

-- 1. Rimuovere il trigger esistente (se presente)
DROP TRIGGER IF EXISTS create_profile_on_signup ON auth.users;

-- 2. Rimuovere la funzione esistente (se presente)
DROP FUNCTION IF EXISTS create_user_profile();

-- 3. Ricreare la funzione con gestione errori migliorata
CREATE OR REPLACE FUNCTION create_user_profile()
RETURNS TRIGGER AS $$
BEGIN
    -- Log dell'inizio della funzione
    RAISE LOG 'create_user_profile: Starting for user_id %', NEW.id;
    
    -- Verificare che la tabella user_profiles esista
    IF NOT EXISTS (
        SELECT 1 FROM information_schema.tables 
        WHERE table_schema = 'public' 
        AND table_name = 'user_profiles'
    ) THEN
        RAISE EXCEPTION 'Table user_profiles does not exist';
    END IF;
    
    -- Tentare l'inserimento del profilo utente
    BEGIN
        INSERT INTO public.user_profiles (user_id, stars)
        VALUES (NEW.id, 0);
        
        RAISE LOG 'create_user_profile: Successfully created profile for user_id %', NEW.id;
        
    EXCEPTION
        WHEN unique_violation THEN
            -- Se il profilo esiste già, non è un errore critico
            RAISE LOG 'create_user_profile: Profile already exists for user_id %', NEW.id;
        WHEN OTHERS THEN
            -- Log dell'errore specifico
            RAISE LOG 'create_user_profile: Error creating profile for user_id %: % %', NEW.id, SQLSTATE, SQLERRM;
            -- Re-raise l'errore per far fallire la transazione
            RAISE;
    END;
    
    RETURN NEW;
END;
$$ LANGUAGE plpgsql SECURITY DEFINER;

-- 4. Ricreare il trigger
CREATE TRIGGER create_profile_on_signup
    AFTER INSERT ON auth.users
    FOR EACH ROW
    EXECUTE FUNCTION create_user_profile();

-- 5. Verificare che tutto sia stato creato correttamente
SELECT 'Trigger ricreato con successo' as result;

-- 6. Mostrare lo stato attuale
SELECT trigger_name, event_manipulation, action_timing
FROM information_schema.triggers 
WHERE event_object_table = 'users' 
AND event_object_schema = 'auth'
AND trigger_name = 'create_profile_on_signup';

SELECT routine_name, security_type
FROM information_schema.routines 
WHERE routine_schema = 'public' 
AND routine_name = 'create_user_profile';

-- 7. Test opzionale della funzione (commentato per sicurezza)
-- ATTENZIONE: Decommentare solo se si vuole testare con un UUID reale
/*
DO $$
DECLARE
    test_result RECORD;
BEGIN
    -- Simulare l'inserimento di un nuovo utente
    -- SOSTITUIRE con un UUID di test valido
    SELECT create_user_profile() INTO test_result;
    RAISE NOTICE 'Test function completed successfully';
EXCEPTION
    WHEN OTHERS THEN
        RAISE NOTICE 'Test function failed: % %', SQLSTATE, SQLERRM;
END $$;
*/