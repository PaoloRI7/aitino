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
                
                {/* Sezione Sponsor */}
                <div className="mt-8 border-t pt-6 w-full max-w-md">
                    <h3 className="text-lg font-bold text-slate-800 mb-3">💜 Sponsor Ufficiale</h3>
                    <div className="bg-gradient-to-r from-pink-100 to-purple-100 rounded-lg p-4 mb-4">
                        <div className="flex items-center justify-center gap-2 mb-2">
                            <span className="text-2xl">👶</span>
                            <span className="text-xl font-bold text-purple-800">Spio Kids</span>
                            <span className="text-2xl">✨</span>
                        </div>
                        <p className="text-sm text-purple-700 font-medium">Abbigliamento bambini</p>
                        <a href="https://www.spio.it" target="_blank" rel="noopener noreferrer" className="text-purple-600 font-semibold hover:text-purple-800 transition-colors">
                            www.spio.it
                        </a>
                        <p className="text-xs text-purple-600 mt-2">Grazie per il supporto! 💖</p>
                    </div>
                </div>
                
                {/* Sezione Ringraziamenti */}
                <div className="mt-6 border-t pt-6 w-full max-w-md">
                    <h3 className="text-lg font-bold text-slate-800 mb-3">🙏 Ringraziamenti Speciali</h3>
                    <div className="bg-gradient-to-r from-blue-100 to-cyan-100 rounded-lg p-4 mb-4">
                        <div className="flex items-center justify-center gap-2 mb-2">
                            <span className="text-2xl">🏫</span>
                            <span className="text-base font-bold text-blue-800 text-center">Scuola Massimo Troisi</span>
                        </div>
                        <p className="text-sm text-blue-700 font-medium text-center">Napoli</p>
                        <p className="text-xs text-blue-600 mt-2 text-center">Per l'ispirazione e il supporto educativo! 📚</p>
                    </div>
                </div>
                
                {/* Sezione Contatti */}
                <div className="mt-6 border-t pt-6 w-full max-w-sm">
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