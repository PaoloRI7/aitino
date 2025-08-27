import React, { useState } from 'react';
import { useAuth } from './AuthContext';
import { translateAuthError } from '../utils/errorTranslations';

interface EmailConfirmationViewProps {
    email: string;
    onConfirmationSuccess: () => void;
    onBack: () => void;
}

export const EmailConfirmationView: React.FC<EmailConfirmationViewProps> = ({ 
    email, 
    onConfirmationSuccess, 
    onBack 
}) => {
    const [confirmationCode, setConfirmationCode] = useState('');
    const { verifyOtp, loading, error } = useAuth();

    const handleSubmit = async (e: React.FormEvent) => {
        e.preventDefault();
        
        const success = await verifyOtp(email, confirmationCode);
        if (success) {
            // Successo - l'utente è ora autenticato automaticamente
            onConfirmationSuccess();
        }
    };

    return (
        <div className="w-full max-w-sm mx-auto animate-fade-in">
            <div className="text-center mb-8">
                <h2 className="text-3xl font-extrabold text-slate-800">Conferma Email</h2>
                <p className="text-slate-500 mt-2">
                    Inserisci il codice di conferma inviato a <strong>{email}</strong>
                </p>
            </div>

            {error && (
                <div className="bg-red-100 border border-red-400 text-red-700 px-4 py-3 rounded-lg relative mb-4" role="alert">
                    <strong className="font-bold">Errore!</strong>
                    <span className="block sm:inline ml-2">{translateAuthError(error.message)}</span>
                </div>
            )}

            <form onSubmit={handleSubmit} className="space-y-4">
                <div>
                    <label htmlFor="confirmation-code" className="block text-sm font-medium text-slate-700">
                        Codice di Conferma
                    </label>
                    <input
                        id="confirmation-code"
                        name="confirmation-code"
                        type="text"
                        required
                        value={confirmationCode}
                        onChange={(e) => setConfirmationCode(e.target.value)}
                        placeholder="Inserisci il codice a 6 cifre"
                        className="mt-1 block w-full px-3 py-2 bg-white border border-slate-300 rounded-md shadow-sm placeholder-slate-400 focus:outline-none focus:ring-teal-500 focus:border-teal-500 sm:text-sm text-center text-lg tracking-widest"
                        maxLength={6}
                        autoFocus
                    />
                </div>
                <div>
                    <button
                        type="submit"
                        disabled={loading || confirmationCode.length !== 6}
                        className="group relative w-full flex justify-center py-2 px-4 border border-transparent text-sm font-medium rounded-md text-white bg-teal-600 hover:bg-teal-700 focus:outline-none focus:ring-2 focus:ring-offset-2 focus:ring-teal-500 disabled:bg-teal-300 disabled:cursor-not-allowed transition"
                    >
                        {loading ? (
                            <div className="flex items-center">
                                <div className="animate-spin rounded-full h-4 w-4 border-b-2 border-white mr-2"></div>
                                Conferma in corso...
                            </div>
                        ) : (
                            'Conferma e Accedi'
                        )}
                    </button>
                </div>
            </form>

            <div className="mt-6 text-center">
                <button 
                    onClick={onBack}
                    className="text-sm text-teal-600 hover:text-teal-500 font-medium"
                >
                    ← Torna al login
                </button>
            </div>

            <div className="mt-4 text-center">
                <p className="text-xs text-slate-500">
                    Non hai ricevuto il codice? Controlla la cartella spam o riprova la registrazione.
                </p>
            </div>
        </div>
    );
};