import React, { useState } from 'react';
import { LoginView } from './LoginView';
import { RegisterView } from './RegisterView';
import { XIcon } from './IconComponents';

type AuthMode = 'login' | 'register';

interface AuthViewProps {
    initialMode: AuthMode;
    onClose: () => void;
}

export const AuthView: React.FC<AuthViewProps> = ({ initialMode, onClose }) => {
    const [mode, setMode] = useState<AuthMode>(initialMode);

    return (
        <div 
            className="fixed inset-0 bg-black/60 z-[100] flex items-center justify-center p-4 animate-fade-in-fast" 
            aria-modal="true" 
            role="dialog"
        >
            <div 
                className="relative bg-white rounded-2xl shadow-2xl p-8 max-w-sm w-full"
            >
                <button
                    onClick={onClose}
                    className="absolute top-3 right-3 p-2 rounded-full text-slate-500 hover:bg-slate-100 transition"
                    aria-label="Chiudi autenticazione"
                >
                    <XIcon className="w-5 h-5" />
                </button>
                {mode === 'login' ? (
                    <LoginView onSwitchToRegister={() => setMode('register')} />
                ) : (
                    <RegisterView onSwitchToLogin={() => setMode('login')} />
                )}
            </div>
        </div>
    );
};
