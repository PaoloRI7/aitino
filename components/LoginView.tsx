import React, { useState, useEffect } from 'react';
import { useAuth } from './AuthContext';
import { LogInIcon } from './IconComponents';

interface LoginViewProps {
    onSwitchToRegister: () => void;
}

export const LoginView: React.FC<LoginViewProps> = ({ onSwitchToRegister }) => {
    const [email, setEmail] = useState('');
    const [password, setPassword] = useState('');
    const { signIn, loading, error, clearError } = useAuth();

    useEffect(() => {
        // Clear any previous auth errors when the component mounts
        clearError();
    }, [clearError]);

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
            {error && (
                <div className="bg-red-100 border border-red-400 text-red-700 px-4 py-3 rounded-lg relative mb-4" role="alert">
                    <strong className="font-bold">Errore!</strong>
                    <span className="block sm:inline ml-2">{error.message}</span>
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
                        className="w-full flex justify-center items-center gap-2 py-2 px-4 border border-transparent rounded-md shadow-sm text-sm font-medium text-white bg-gradient-to-br from-teal-500 to-cyan-600 hover:from-teal-600 hover:to-cyan-700 focus:outline-none focus:ring-2 focus:ring-offset-2 focus:ring-teal-500 disabled:opacity-50 disabled:cursor-not-allowed"
                    >
                        <LogInIcon className="w-5 h-5"/>
                        {loading ? 'Accesso in corso...' : 'Accedi'}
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
