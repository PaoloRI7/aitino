import React, { useState } from 'react';
import { LoginView } from './LoginView';
import { RegisterView } from './RegisterView';
import { EmailConfirmationView } from './EmailConfirmationView';
import { XIcon } from './IconComponents';
import { useAuth } from './AuthContext';

type AuthMode = 'login' | 'register' | 'email-confirmation';

interface AuthViewProps {
    initialMode: AuthMode;
    onClose: () => void;
}

export const AuthView: React.FC<AuthViewProps> = ({ initialMode, onClose }) => {
    const [mode, setMode] = useState<AuthMode>(initialMode);
    const [showEmailConfirmation, setShowEmailConfirmation] = useState(false);
    const [registeredEmail, setRegisteredEmail] = useState('');
    const { clearError } = useAuth();

    const handleClose = () => {
        clearError();
        onClose();
    };

    const handleSwitchToRegister = () => {
        clearError();
        setMode('register');
    };

    const handleSwitchToLogin = () => {
        clearError();
        setShowEmailConfirmation(false);
        setMode('login');
    };

    const handleRegistrationSuccess = (email: string) => {
        clearError();
        setRegisteredEmail(email);
        setMode('email-confirmation');
    };

    const handleEmailConfirmationSuccess = () => {
        clearError();
        onClose(); // Chiudi la modale dopo il login automatico
    };

    const handleBackToLogin = () => {
        clearError();
        setShowEmailConfirmation(true);
        setMode('login');
    };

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
                    onClick={handleClose}
                    className="absolute top-3 right-3 p-2 rounded-full text-slate-500 hover:bg-slate-100 transition"
                    aria-label="Chiudi autenticazione"
                >
                    <XIcon className="w-5 h-5" />
                </button>
                {mode === 'login' ? (
                    <LoginView 
                        onSwitchToRegister={handleSwitchToRegister} 
                        showEmailConfirmationMessage={showEmailConfirmation}
                    />
                ) : mode === 'register' ? (
                    <RegisterView 
                        onSwitchToLogin={handleSwitchToLogin} 
                        onRegistrationSuccess={handleRegistrationSuccess}
                    />
                ) : (
                    <EmailConfirmationView 
                        email={registeredEmail}
                        onConfirmationSuccess={handleEmailConfirmationSuccess}
                        onBack={handleBackToLogin}
                    />
                )}
            </div>
        </div>
    );
};
