import React, { useState } from 'react';
import { UserIcon, StarIcon } from './IconComponents';
import { AiTinoCharacter } from './AiTinoCharacter';

interface HeaderProps {
  onHome: () => void;
  onUserClick: () => void;
  isLoggedIn: boolean;
  userPoints?: number;
  onLoginClick?: () => void;
  onRegisterClick?: () => void;
}

// Componente per il menu mobile di autenticazione
const MobileAuthMenu: React.FC<{
  onLoginClick?: () => void;
  onRegisterClick?: () => void;
}> = ({ onLoginClick, onRegisterClick }) => {
  const [isOpen, setIsOpen] = useState(false);

  return (
    <div className="relative sm:hidden">
      {/* Bottone hamburger */}
      <button
        onClick={() => setIsOpen(!isOpen)}
        className="p-2 rounded-lg hover:bg-white/20 transition-colors"
        aria-label="Menu autenticazione"
      >
        <svg className="w-6 h-6 text-white" fill="none" stroke="currentColor" viewBox="0 0 24 24">
          <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M4 6h16M4 12h16M4 18h16" />
        </svg>
      </button>

      {/* Dropdown menu */}
      {isOpen && (
        <>
          {/* Overlay per chiudere il menu */}
          <div 
            className="fixed inset-0 z-10" 
            onClick={() => setIsOpen(false)}
          />
          
          {/* Menu dropdown */}
          <div className="absolute right-0 top-full mt-2 w-48 bg-white rounded-lg shadow-lg border border-gray-200 z-20 overflow-hidden">
            <button
              onClick={() => {
                onLoginClick?.();
                setIsOpen(false);
              }}
              className="w-full px-4 py-3 text-left text-gray-700 hover:bg-gray-50 transition-colors border-b border-gray-100"
            >
              <div className="flex items-center gap-2">
                <svg className="w-4 h-4 text-teal-600" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                  <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M11 16l-4-4m0 0l4-4m-4 4h14m-5 4v1a3 3 0 01-3 3H6a3 3 0 01-3-3V7a3 3 0 013-3h7a3 3 0 013 3v1" />
                </svg>
                <span className="font-medium">Accedi</span>
              </div>
            </button>
            
            <button
              onClick={() => {
                onRegisterClick?.();
                setIsOpen(false);
              }}
              className="w-full px-4 py-3 text-left text-white bg-teal-600 hover:bg-teal-700 transition-colors"
            >
              <div className="flex items-center gap-2">
                <svg className="w-4 h-4 text-white" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                  <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M18 9v3m0 0v3m0-3h3m-3 0h-3m-2-5a4 4 0 11-8 0 4 4 0 018 0zM3 20a6 6 0 0112 0v1H3v-1z" />
                </svg>
                <span className="font-semibold">Registrati</span>
              </div>
            </button>
          </div>
        </>
      )}
    </div>
  );
};

export const Header: React.FC<HeaderProps> = ({ 
  onHome,
  onUserClick, 
  isLoggedIn, 
  userPoints = 0, 
  onLoginClick, 
  onRegisterClick 
}) => {
  return (
    <header className="relative z-20 bg-gradient-to-r from-teal-500 to-cyan-500 text-white shadow-md">
      <div className="container mx-auto px-4 sm:px-6 lg:px-8">
        <div className="flex items-center justify-between h-20">
          <a href="/" aria-label="AiTino: torna alla home"
            onClick={event => {
              if (event.metaKey || event.ctrlKey || event.shiftKey || event.altKey) return;
              event.preventDefault();
              onHome();
            }}
            className="flex items-center gap-2 rounded-lg focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-4">
            <AiTinoCharacter variant="logo" size={44} title="AiTino" className="drop-shadow-lg" />
            <span
              className="text-2xl font-bold tracking-widest text-white drop-shadow-lg"
              style={{ fontFamily: 'Fredoka, sans-serif', fontWeight: '700' }}
            >
              AiTINO
            </span>
          </a>
          
          {isLoggedIn ? (
            // Utente loggato: icona utente + contatore punti
            <div className="flex items-center gap-3">
              <div className="flex items-center gap-1 bg-white/20 backdrop-blur-sm px-3 py-1.5 rounded-full">
                <StarIcon className="w-4 h-4 text-yellow-300" />
                <span className="text-sm font-medium text-white">{userPoints}</span>
              </div>
              <button
                onClick={onUserClick}
                className="p-2 rounded-full hover:bg-white/20 transition-all duration-200 hover:scale-105 active:scale-95 ring-2 ring-white/30 hover:ring-white/50"
                aria-label="Menu utente"
                title="Clicca per aprire il menu utente"
              >
                <UserIcon className="w-8 h-8 text-white drop-shadow-sm" />
              </button>
            </div>
          ) : (
             // Utente non loggato: bottoni Accedi e Registrati con design responsive
             <>
               {/* Desktop: bottoni affiancati */}
               <div className="hidden sm:flex items-center gap-2">
                 <button
                   onClick={onLoginClick}
                   className="px-4 py-2 text-sm font-medium text-white hover:bg-white/20 rounded-lg transition-colors"
                 >
                   Accedi
                 </button>
                 <button
                   onClick={onRegisterClick}
                   className="px-4 py-2 text-sm font-medium bg-white text-teal-600 hover:bg-white/90 rounded-lg transition-colors font-semibold"
                 >
                   Registrati
                 </button>
               </div>
               
               {/* Mobile: menu compatto */}
               <MobileAuthMenu onLoginClick={onLoginClick} onRegisterClick={onRegisterClick} />
             </>
           )}
        </div>
      </div>
    </header>
  );
};
