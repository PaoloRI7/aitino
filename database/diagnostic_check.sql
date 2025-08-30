-- Script diagnostico per identificare problemi con la registrazione utente
-- Eseguire questo script nel SQL Editor di Supabase per diagnosticare l'errore 500

-- 1. Verificare l'esistenza delle tabelle
SELECT 'Tabelle esistenti:' as check_type;
SELECT table_name, table_schema 
FROM information_schema.tables 
WHERE table_name IN ('user_profiles', 'study_sessions') 
AND table_schema = 'public';

-- 2. Verificare l'esistenza delle funzioni
SELECT 'Funzioni esistenti:' as check_type;
SELECT routine_name, routine_type, security_type
FROM information_schema.routines 
WHERE routine_schema = 'public' 
AND routine_name IN ('create_user_profile', 'update_updated_at_column', 'increment_user_stars');

-- 3. Verificare i trigger sulla tabella auth.users
SELECT 'Trigger su auth.users:' as check_type;
SELECT trigger_name, event_manipulation, action_timing, action_statement
FROM information_schema.triggers 
WHERE event_object_table = 'users' 
AND event_object_schema = 'auth';

-- 4. Verificare le policy RLS su user_profiles
SELECT 'Policy RLS su user_profiles:' as check_type;
SELECT schemaname, tablename, policyname, permissive, roles, cmd, qual, with_check
FROM pg_policies 
WHERE tablename = 'user_profiles';

-- 5. Verificare la struttura della tabella user_profiles
SELECT 'Struttura user_profiles:' as check_type;
SELECT column_name, data_type, is_nullable, column_default
FROM information_schema.columns 
WHERE table_name = 'user_profiles' 
AND table_schema = 'public'
ORDER BY ordinal_position;

-- 6. Testare manualmente la funzione create_user_profile
-- ATTENZIONE: Questo test inserirà un record temporaneo
SELECT 'Test funzione create_user_profile:' as check_type;
-- Uncomment the following lines to test (replace with a real user ID)
-- DO $$
-- DECLARE
--     test_user_id UUID := '00000000-0000-0000-0000-000000000000'; -- Replace with actual user ID
-- BEGIN
--     -- Try to insert a test profile
--     INSERT INTO user_profiles (user_id, stars) VALUES (test_user_id, 0);
--     RAISE NOTICE 'Test insert successful';
--     -- Clean up
--     DELETE FROM user_profiles WHERE user_id = test_user_id;
--     RAISE NOTICE 'Test cleanup successful';
-- EXCEPTION
--     WHEN OTHERS THEN
--         RAISE NOTICE 'Test failed: %', SQLERRM;
-- END $$;

-- 7. Verificare i permessi sulla tabella user_profiles
SELECT 'Permessi user_profiles:' as check_type;
SELECT grantee, privilege_type, is_grantable
FROM information_schema.table_privileges 
WHERE table_name = 'user_profiles' 
AND table_schema = 'public';

-- 8. Verificare se RLS è abilitato
SELECT 'RLS Status:' as check_type;
SELECT schemaname, tablename, rowsecurity, forcerowsecurity
FROM pg_tables 
WHERE tablename IN ('user_profiles', 'study_sessions')
AND schemaname = 'public';

-- 9. Controllare eventuali constraint problematiche
SELECT 'Constraint su user_profiles:' as check_type;
SELECT constraint_name, constraint_type, table_name
FROM information_schema.table_constraints 
WHERE table_name = 'user_profiles' 
AND table_schema = 'public';

-- 10. Verificare foreign key verso auth.users
SELECT 'Foreign Keys:' as check_type;
SELECT 
    tc.constraint_name,
    tc.table_name,
    kcu.column_name,
    ccu.table_name AS foreign_table_name,
    ccu.column_name AS foreign_column_name
FROM information_schema.table_constraints AS tc
JOIN information_schema.key_column_usage AS kcu
    ON tc.constraint_name = kcu.constraint_name
JOIN information_schema.constraint_column_usage AS ccu
    ON ccu.constraint_name = tc.constraint_name
WHERE tc.constraint_type = 'FOREIGN KEY'
AND tc.table_name = 'user_profiles';

SELECT 'Diagnostica completata. Controlla i risultati sopra per identificare il problema.' as result;