import React from 'react';
import { logoAitino } from '../assets/images';

interface CreditsViewProps {
    onClose: () => void;
}

export const CreditsView: React.FC<CreditsViewProps> = ({ onClose }) => {
    return (
        <div className="animate-fade-in p-4 text-center flex flex-col items-center justify-center h-full">
            <div className="flex-grow flex flex-col items-center justify-center">
                <div className="mb-6 flex flex-col items-center">
                    <div className="flex items-center gap-3 mb-4">
                        <img
                            src={logoAitino}
                            alt="AiTINO Logo"
                            className="w-16 h-16 object-contain"
                        />
                        <span className="text-3xl font-bold text-slate-800 tracking-wider" style={{ fontFamily: 'Fredoka, sans-serif', fontWeight: '700' }}>AiTINO</span>
                    </div>
                </div>
                <h2 className="text-3xl font-extrabold text-slate-800 mb-2">Creato con Magia da</h2>
                <p className="text-xl font-bold text-slate-700">
                    Paolo Russolillo & Martina Russolillo
                </p>
                <div className="mt-8 border-t pt-6 w-full max-w-sm">
                     <p className="text-slate-600">Per informazioni e contatti:</p>
                     <a href="mailto:paolo@russolillo.com" className="font-semibold text-teal-600 hover:text-teal-700 transition-colors">
                        paolo@russolillo.com
                     </a>
                </div>
            </div>
            <div className="py-4">
                 <button
                    onClick={onClose}
                    className="px-8 py-3 bg-gradient-to-br from-teal-500 to-cyan-600 text-white font-bold rounded-full shadow-lg hover:shadow-xl transition-all transform hover:-translate-y-0.5"
                >
                    Chiudi
                </button>
            </div>
        </div>
    );
};