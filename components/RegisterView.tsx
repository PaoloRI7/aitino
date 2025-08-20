import React, { useState, useEffect } from 'react';
import { useAuth } from './AuthContext';
import { UserPlusIcon } from './IconComponents';

interface RegisterViewProps {
    onSwitchToLogin: () => void;
}

export const RegisterView: React.FC<RegisterViewProps> = ({ onSwitchToLogin }) => {
    const [email, setEmail] = useState('');
    const [password, setPassword] = useState('');
    const { signUp, loading, error, clearError } = useAuth();
    const [message, setMessage] = useState('');

     useEffect(() => {
        clearError();
    }, [clearError]);

    const handleSubmit = async (e: React.FormEvent) => {
        e.preventDefault();
        setMessage('');
        await signUp({ email, password });
        if (!error) {
            setMessage('Registrazione completata! Controlla la tua email per confermare il tuo account.');
        }
    };

    return (
        <div className="w-full max-w-sm mx-auto animate-fade-in">
            <div className="text-center mb-8">
                <h2 className="text-3xl font-extrabold text-slate-800">Crea il tuo Account</h2>
                <p className="text-slate-500 mt-2">Unisciti alla magia e potenzia il tuo studio!</p>
            </div>
            {error && (
                <div className="bg-red-100 border border-red-400 text-red-700 px-4 py-3 rounded-lg relative mb-4" role="alert">
                    <strong className="font-bold">Errore!</strong>
                    <span className="block sm:inline ml-2">{error.message}</span>
                </div>
            )}
             {message && !error && (
                <div className="bg-green-100 border border-green-400 text-green-700 px-4 py-3 rounded-lg relative mb-4" role="alert">
                    <strong className="font-bold">Successo!</strong>
                    <span className="block sm:inline ml-2">{message}</span>
                </div>
            )}
            <form onSubmit={handleSubmit} className="space-y-4">
                <div>
                    <label htmlFor="email-reg" className="block text-sm font-medium text-slate-700">Email</label>
                    <input
                        id="email-reg"
                        name="email"
                        type="email"
                        autoComplete="email"
                        required
                        value={email}
                        onChange={(e) => setEmail(e.target.value)}
                        className="mt-1 block w-full px-3 py-2 bg-white border border-slate-300 rounded-md shadow-sm placeholder-slate-400 focus:outline-none focus:ring-teal-500 focus:border-teal-500 sm:text-sm"
                    />
                </div>
                <div>
                    <label htmlFor="password-reg"  className="block text-sm font-medium text-slate-700">Password</label>
                    <input
                        id="password-reg"
                        name="password"
                        type="password"
                        autoComplete="new-password"
                        required
                        minLength={6}
                        value={password}
                        onChange={(e) => setPassword(e.target.value)}
                        className="mt-1 block w-full px-3 py-2 bg-white border border-slate-300 rounded-md shadow-sm placeholder-slate-400 focus:outline-none focus:ring-teal-500 focus:border-teal-500 sm:text-sm"
                    />
                     <p className="mt-2 text-xs text-slate-500">Minimo 6 caratteri.</p>
                </div>
                <div>
                    <button
                        type="submit"
                        disabled={loading}
                        className="w-full flex justify-center items-center gap-2 py-2 px-4 border border-transparent rounded-md shadow-sm text-sm font-medium text-white bg-gradient-to-br from-yellow-400 to-orange-500 hover:from-yellow-500 hover:to-orange-600 focus:outline-none focus:ring-2 focus:ring-offset-2 focus:ring-yellow-500 disabled:opacity-50 disabled:cursor-not-allowed"
                    >
                        <UserPlusIcon className="w-5 h-5"/>
                        {loading ? 'Creazione in corso...' : 'Crea Account'}
                    </button>
                </div>
            </form>
            <p className="mt-6 text-center text-sm text-slate-600">
                Hai già un account?{' '}
                <button onClick={onSwitchToLogin} className="font-medium text-teal-600 hover:text-teal-500">
                    Accedi
                </button>
            </p>
        </div>
    );
};
