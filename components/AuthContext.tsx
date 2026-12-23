import React, { createContext, useState, useEffect, useContext, ReactNode } from 'react';
import { supabase } from '../services/supabaseClient';
import type { Session, User, AuthError, SignUpWithPasswordCredentials } from '@supabase/supabase-js';

interface AuthContextType {
    session: Session | null;
    user: User | null;
    loading: boolean;
    error: AuthError | null;
    signIn: (credentials: SignUpWithPasswordCredentials) => Promise<void>;
    signUp: (credentials: SignUpWithPasswordCredentials) => Promise<boolean>;
    signOut: () => Promise<void>;
    verifyOtp: (email: string, token: string) => Promise<boolean>;
    clearError: () => void;
}

const AuthContext = createContext<AuthContextType | undefined>(undefined);

export const AuthProvider: React.FC<{ children: ReactNode }> = ({ children }) => {
    const [session, setSession] = useState<Session | null>(null);
    const [user, setUser] = useState<User | null>(null);
    const [loading, setLoading] = useState(true);
    const [error, setError] = useState<AuthError | null>(null);

    useEffect(() => {
        const client = supabase;
        if (!client) {
            setLoading(false);
            return;
        }

        const getSession = async () => {
            const { data: { session } } = await client.auth.getSession();
            setSession(session);
            setUser(session?.user ?? null);
            setLoading(false);
        };
        
        getSession();

        const { data: { subscription } } = client.auth.onAuthStateChange((_event, session) => {
            setSession(session);
            setUser(session?.user ?? null);
        });

        return () => subscription.unsubscribe();
    }, []);
    
    const clearError = () => setError(null);
    
    const createNotConfiguredError = (): AuthError => ({
        name: 'AuthConfigurationError',
        message: "Supabase non è configurato. Controlla le variabili d'ambiente."
    } as AuthError);

    const signIn = async (credentials: SignUpWithPasswordCredentials) => {
        if (!supabase) {
            setError(createNotConfiguredError());
            return;
        }
        setLoading(true);
        const { error } = await supabase.auth.signInWithPassword(credentials);
        if (error) {
            setError(error);
        } else {
            setError(null); // Pulisci errori precedenti in caso di successo
        }
        setLoading(false);
    };

    const signUp = async (credentials: SignUpWithPasswordCredentials): Promise<boolean> => {
        if (!supabase) {
            setError(createNotConfiguredError());
            return false;
        }
        setLoading(true);
        const { error } = await supabase.auth.signUp(credentials);
        if (error) {
            setError(error);
            setLoading(false);
            return false;
        } else {
            setError(null); // Pulisci errori precedenti in caso di successo
            setLoading(false);
            return true;
        }
    };

    const signOut = async () => {
        if (!supabase) {
            setError(createNotConfiguredError());
            return;
        }
        setError(null);
        setLoading(true);
        try {
            await supabase.auth.signOut();
        } catch (error) {
            console.error('Logout error:', error);
        } finally {
            setLoading(false);
        }
    };

    const verifyOtp = async (email: string, token: string): Promise<boolean> => {
        if (!supabase) {
            setError(createNotConfiguredError());
            return false;
        }
        setLoading(true);
        const { error } = await supabase.auth.verifyOtp({
            email,
            token,
            type: 'signup'
        });
        if (error) {
            setError(error);
            setLoading(false);
            return false;
        } else {
            setError(null);
            setLoading(false);
            return true;
        }
    };

    const value = {
        session,
        user,
        loading,
        error,
        signIn,
        signUp,
        signOut,
        verifyOtp,
        clearError,
    };

    return (
        <AuthContext.Provider value={value}>
            {children}
        </AuthContext.Provider>
    );
};

export const useAuth = (): AuthContextType => {
    const context = useContext(AuthContext);
    if (context === undefined) {
        throw new Error('useAuth must be used within an AuthProvider');
    }
    return context;
};
