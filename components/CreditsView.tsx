import React from 'react';

interface CreditsViewProps {
    onClose: () => void;
}

export const CreditsView: React.FC<CreditsViewProps> = ({ onClose }) => {
    return (
        <div className="animate-fade-in p-4 text-center flex flex-col items-center justify-center h-full">
            <div className="flex-grow flex flex-col items-center justify-center mt-8">
                <h2 className="text-2xl font-extrabold text-slate-800 mb-2">creato con passione da</h2>
                <div className="text-xl font-bold text-slate-700 leading-tight mb-3">
                    <div>Martina Russolillo</div>
                    <div>Paolo Russolillo</div>
                </div>
                
                {/* Sezione Contatti */}
                <div className="mb-4">
                     <p className="text-slate-600 text-sm">Per informazioni e contatti:</p>
                     <a href="mailto:paolo@russolillo.com" className="font-semibold text-teal-600 hover:text-teal-700 transition-colors">
                        paolo@russolillo.com
                     </a>
                </div>
                
                {/* Sezione Sponsor */}
                <div className="mt-3 border-t pt-3 w-full max-w-md">
                    <h3 className="text-lg font-bold text-slate-800 mb-2">💜 Sponsor Ufficiale</h3>
                    <div className="bg-gradient-to-r from-pink-100 to-purple-100 rounded-lg p-3 mb-3">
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
                <div className="mt-1 border-t pt-3 w-full max-w-md">
                    <h3 className="text-lg font-bold text-slate-800 mb-2">🙏 Ringraziamenti Speciali</h3>
                    <div className="bg-gradient-to-r from-blue-100 to-cyan-100 rounded-lg p-3 mb-3">
                        <div className="flex items-center justify-center gap-2 mb-2">
                            <span className="text-2xl">🏫</span>
                            <span className="text-base font-bold text-blue-800 text-center">Scuola Massimo Troisi</span>
                        </div>
                        <p className="text-sm text-blue-700 font-medium text-center">Napoli</p>
                        <p className="text-xs text-blue-600 mt-2 text-center">Per l'ispirazione e il supporto educativo! 📚</p>
                    </div>
                </div>
                

            </div>
            <div className="absolute top-4 left-4">
                <button
                    onClick={onClose}
                    className="p-2 text-slate-600 hover:text-slate-800 transition-colors"
                >
                    <svg className="w-6 h-6" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                        <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M15 19l-7-7 7-7" />
                    </svg>
                </button>
            </div>
        </div>
    );
};