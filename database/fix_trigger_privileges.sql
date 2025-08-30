-- Script per correggere i privilegi delle funzioni trigger
-- Eseguire questo script se si riceve l'errore "permission denied for table user_profiles"
-- durante la registrazione utente

-- Aggiorna la funzione per creare automaticamente il profilo utente
-- con SECURITY DEFINER per garantire i privilegi necessari
CREATE OR REPLACE FUNCTION create_user_profile()
RETURNS TRIGGER AS $$
BEGIN
    INSERT INTO user_profiles (user_id, stars)
    VALUES (NEW.id, 0);
    RETURN NEW;
END;
$$ language 'plpgsql' SECURITY DEFINER;

-- Aggiorna la funzione per aggiornare automaticamente updated_at
-- con SECURITY DEFINER per garantire i privilegi necessari
CREATE OR REPLACE FUNCTION update_updated_at_column()
RETURNS TRIGGER AS $$
BEGIN
    NEW.updated_at = NOW();
    RETURN NEW;
END;
$$ language 'plpgsql' SECURITY DEFINER;

-- Verifica che i trigger esistano (dovrebbero essere già presenti)
-- Se non esistono, eseguire lo schema completo invece di questo script

-- Commenti per documentazione
COMMENT ON FUNCTION create_user_profile() IS 'Crea automaticamente un profilo utente alla registrazione - con SECURITY DEFINER per privilegi';
COMMENT ON FUNCTION update_updated_at_column() IS 'Aggiorna automaticamente il campo updated_at - con SECURITY DEFINER per privilegi';

-- Query per verificare che le funzioni siano state aggiornate correttamente
SELECT 
    routine_name,
    routine_type,
    security_type
FROM information_schema.routines 
WHERE routine_schema = 'public' 
AND routine_name IN ('create_user_profile', 'update_updated_at_column');

-- Il risultato dovrebbe mostrare security_type = 'DEFINER' per entrambe le funzioni