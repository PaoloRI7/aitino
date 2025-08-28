import React from 'react';
import { XIcon } from './IconComponents';

interface AuthRequiredModalProps {
  isOpen: boolean;
  onClose: () => void;
  onLogin: () => void;
  onRegister: () => void;
  title?: string;
  message?: string;
}

export const AuthRequiredModal: React.FC<AuthRequiredModalProps> = ({
  isOpen,
  onClose,
  onLogin,
  onRegister,
  title = "Accesso Richiesto",
  message = "Per condividere una sessione devi prima effettuare il login."
}) => {
  if (!isOpen) return null;

  return (
    <div 
      className="fixed inset-0 bg-black/60 z-[100] flex items-center justify-center p-4 animate-fade-in-fast" 
      aria-modal="true" 
      role="dialog"
    >
      <div className="relative bg-white rounded-2xl shadow-2xl p-8 max-w-md w-full">
        <button
          onClick={onClose}
          className="absolute top-3 right-3 p-2 rounded-full text-slate-500 hover:bg-slate-100 transition"
          aria-label="Chiudi modale"
        >
          <XIcon className="w-5 h-5" />
        </button>
        
        <div className="text-center mb-6">
          <div className="mx-auto flex items-center justify-center w-12 h-12 rounded-full bg-teal-100 mb-4">
            <span className="text-2xl">🔐</span>
          </div>
          <h3 className="text-xl font-bold text-slate-800 mb-2">{title}</h3>
          <p className="text-slate-600">{message}</p>
        </div>
        
        <div className="flex flex-col gap-3">
          <button
            onClick={onLogin}
            className="w-full px-4 py-3 bg-teal-500 text-white font-semibold rounded-lg hover:bg-teal-600 transition-colors"
          >
            Accedi
          </button>
          <button
            onClick={onRegister}
            className="w-full px-4 py-3 bg-slate-100 text-slate-700 font-semibold rounded-lg hover:bg-slate-200 transition-colors"
          >
            Registrati
          </button>
          <button
            onClick={onClose}
            className="w-full px-4 py-2 text-slate-500 hover:text-slate-700 transition-colors text-sm"
          >
            Annulla
          </button>
        </div>
      </div>
    </div>
  );
};