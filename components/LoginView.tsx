import React, { useState } from 'react';
import { useAuth } from './AuthContext';
import { LogInIcon } from './IconComponents';
import { translateAuthError } from '../utils/errorTranslations';

interface LoginViewProps {
    onSwitchToRegister: () => void;
    showEmailConfirmationMessage?: boolean;
}

export const LoginView: React.FC<LoginViewProps> = ({ onSwitchToRegister, showEmailConfirmationMessage = false }) => {
    const [email, setEmail] = useState('');
    const [password, setPassword] = useState('');
    const { signIn, loading, error, clearError } = useAuth();

    // Removed useEffect cleanup to prevent error clearing during login attempts
    // Errors will be cleared only when switching views or closing modal

    const handleSubmit = (e: React.FormEvent) => {
        e.preventDefault();
        signIn({ email, password });
    };

    return (
        <div className="w-full max-w-sm mx-auto animate-fade-in">
            <div className="text-center mb-8">
                <h2 className="text-3xl font-extrabold text-slate-800">Bentornato!</h2>
                <p className="text-slate-500 mt-2">Accedi per continuare la tua avventura magica.</p>
            </div>
            {showEmailConfirmationMessage && (
                <div className="bg-blue-100 border-2 border-blue-400 text-blue-800 px-4 py-4 rounded-lg relative mb-6 animate-fade-in-fast shadow-lg" role="alert">
                    <div className="flex items-start">
                        <div className="flex-shrink-0">
                            <svg className="w-6 h-6 text-blue-500 mt-0.5" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                                <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M3 8l7.89 4.26a2 2 0 002.22 0L21 8M5 19h14a2 2 0 002-2V7a2 2 0 00-2-2H5a2 2 0 00-2 2v10a2 2 0 002 2z" />
                            </svg>
                        </div>
                        <div className="ml-3 flex-1">
                            <p className="text-blue-700 font-medium">Controlla la tua email per confermare l'indirizzo prima di accedere</p>
                            <p className="text-blue-600 text-sm mt-1">Potrebbe essere necessario controllare anche la cartella spam.</p>
                        </div>
                    </div>
                </div>
            )}
            {error && (
                <div className="bg-red-100 border-2 border-red-400 text-red-800 px-4 py-4 rounded-lg relative mb-6 animate-fade-in-fast shadow-lg" role="alert">
                    <div className="flex items-start">
                        <div className="flex-shrink-0">
                            <svg className="w-6 h-6 text-red-500 mt-0.5" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                                <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M12 9v2m0 4h.01m-6.938 4h13.856c1.54 0 2.502-1.667 1.732-2.5L13.732 4c-.77-.833-1.964-.833-2.732 0L3.732 16.5c-.77.833.192 2.5 1.732 2.5z" />
                            </svg>
                        </div>
                        <div className="ml-3 flex-1">
                            <h3 className="text-lg font-bold text-red-800 mb-1">⚠️ Errore di Accesso</h3>
                            <p className="text-red-700 font-medium">{translateAuthError(error)}</p>
                            <p className="text-red-600 text-sm mt-1">Controlla le tue credenziali e riprova.</p>
                        </div>
                    </div>
                </div>
            )}
            <form onSubmit={handleSubmit} className="space-y-4">
                <div>
                    <label htmlFor="email" className="block text-sm font-medium text-slate-700">Email</label>
                    <input
                        id="email"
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
                    <label htmlFor="password"  className="block text-sm font-medium text-slate-700">Password</label>
                    <input
                        id="password"
                        name="password"
                        type="password"
                        autoComplete="current-password"
                        required
                        value={password}
                        onChange={(e) => setPassword(e.target.value)}
                        className="mt-1 block w-full px-3 py-2 bg-white border border-slate-300 rounded-md shadow-sm placeholder-slate-400 focus:outline-none focus:ring-teal-500 focus:border-teal-500 sm:text-sm"
                    />
                </div>
                <div>
                    <button
                        type="submit"
                        disabled={loading}
                        className={`w-full flex justify-center items-center gap-2 py-2 px-4 border border-transparent rounded-md shadow-sm text-sm font-medium text-white transition-all duration-200 ${
                            loading 
                                ? 'bg-gray-400 cursor-not-allowed' 
                                : 'bg-gradient-to-br from-teal-500 to-cyan-600 hover:from-teal-600 hover:to-cyan-700 focus:outline-none focus:ring-2 focus:ring-offset-2 focus:ring-teal-500'
                        }`}
                    >
                        {loading ? (
                            <>
                                <svg className="animate-spin -ml-1 mr-2 h-5 w-5 text-white" xmlns="http://www.w3.org/2000/svg" fill="none" viewBox="0 0 24 24">
                                    <circle className="opacity-25" cx="12" cy="12" r="10" stroke="currentColor" strokeWidth="4"></circle>
                                    <path className="opacity-75" fill="currentColor" d="M4 12a8 8 0 018-8V0C5.373 0 0 5.373 0 12h4zm2 5.291A7.962 7.962 0 014 12H0c0 3.042 1.135 5.824 3 7.938l3-2.647z"></path>
                                </svg>
                                Accesso in corso...
                            </>
                        ) : (
                            <>
                                <LogInIcon className="w-5 h-5"/>
                                Accedi
                            </>
                        )}
                    </button>
                </div>
            </form>
            <p className="mt-6 text-center text-sm text-slate-600">
                Non hai un account?{' '}
                <button onClick={onSwitchToRegister} className="font-medium text-teal-600 hover:text-teal-500">
                    Registrati
                </button>
            </p>
        </div>
    );
};
