-- Query SQL per aggiungere il sistema di stelle agli utenti
-- Eseguire questa query nel SQL Editor di Supabase

-- Creare la tabella profili utente
CREATE TABLE IF NOT EXISTS user_profiles (
    id UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
    user_id UUID NOT NULL REFERENCES auth.users(id) ON DELETE CASCADE UNIQUE,
    stars INTEGER NOT NULL DEFAULT 0,
    created_at TIMESTAMP WITH TIME ZONE DEFAULT NOW(),
    updated_at TIMESTAMP WITH TIME ZONE DEFAULT NOW()
);

-- Creare indice per performance
CREATE INDEX IF NOT EXISTS idx_user_profiles_user_id ON user_profiles(user_id);

-- Abilitare Row Level Security (RLS)
ALTER TABLE user_profiles ENABLE ROW LEVEL SECURITY;

-- Creare policy RLS - gli utenti possono vedere solo il proprio profilo
CREATE POLICY "Users can view own profile" ON user_profiles
    FOR SELECT USING (auth.uid() = user_id);

-- Policy per inserire il proprio profilo
CREATE POLICY "Users can insert own profile" ON user_profiles
    FOR INSERT WITH CHECK (auth.uid() = user_id);

-- Policy per aggiornare il proprio profilo
CREATE POLICY "Users can update own profile" ON user_profiles
    FOR UPDATE USING (auth.uid() = user_id);

-- Funzione per aggiornare automaticamente updated_at
CREATE OR REPLACE FUNCTION update_updated_at_column()
RETURNS TRIGGER AS $$
BEGIN
    NEW.updated_at = NOW();
    RETURN NEW;
END;
$$ language 'plpgsql' SECURITY DEFINER;

-- Trigger per aggiornare automaticamente updated_at
CREATE TRIGGER update_user_profiles_updated_at
    BEFORE UPDATE ON user_profiles
    FOR EACH ROW
    EXECUTE FUNCTION update_updated_at_column();

-- Funzione per creare automaticamente un profilo quando un utente si registra
CREATE OR REPLACE FUNCTION create_user_profile()
RETURNS TRIGGER AS $$
BEGIN
    INSERT INTO user_profiles (user_id, stars)
    VALUES (NEW.id, 0);
    RETURN NEW;
END;
$$ language 'plpgsql' SECURITY DEFINER;

-- Trigger per creare automaticamente il profilo alla registrazione
CREATE TRIGGER create_profile_on_signup
    AFTER INSERT ON auth.users
    FOR EACH ROW
    EXECUTE FUNCTION create_user_profile();

-- Aggiungere il campo is_public alla tabella study_sessions se non esiste già
ALTER TABLE study_sessions 
ADD COLUMN IF NOT EXISTS is_public BOOLEAN DEFAULT FALSE;

-- Funzione RPC per incrementare atomicamente le stelle dell'utente
CREATE OR REPLACE FUNCTION increment_user_stars(p_user_id UUID, increment_amount INTEGER DEFAULT 1)
RETURNS VOID AS $$
BEGIN
    -- Inserisce il profilo se non esiste, altrimenti incrementa le stelle
    INSERT INTO user_profiles (user_id, stars)
    VALUES (p_user_id, increment_amount)
    ON CONFLICT (user_id)
    DO UPDATE SET 
        stars = user_profiles.stars + increment_amount,
        updated_at = NOW();
END;
$$ LANGUAGE plpgsql SECURITY DEFINER;

-- Permetti agli utenti autenticati di chiamare questa funzione
GRANT EXECUTE ON FUNCTION increment_user_stars(UUID, INTEGER) TO authenticated;

-- Commenti per documentazione
COMMENT ON TABLE user_profiles IS 'Profili utente con sistema di stelle e gamification';
COMMENT ON COLUMN user_profiles.stars IS 'Numero di stelle guadagnate dall\'utente salvando sessioni';
COMMENT ON COLUMN user_profiles.user_id IS 'Riferimento all\'utente in auth.users';
COMMENT ON FUNCTION increment_user_stars(UUID, INTEGER) IS 'Incrementa atomicamente le stelle dell\'utente';