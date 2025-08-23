import React from 'react';
import { UserCircleIcon } from './IconComponents';

interface HeaderProps {
    onNavigateHome: () => void;
    onMenuClick: () => void;
}

export const Header: React.FC<HeaderProps> = ({ onNavigateHome, onMenuClick }) => {
  return (
    <header className="relative z-20 bg-gradient-to-r from-teal-500 to-cyan-500 text-white shadow-md">
      <div className="container mx-auto px-4 sm:px-6 lg:px-8">
        <div className="flex items-center justify-between h-20">
          <button onClick={onNavigateHome} className="flex items-center gap-2 cursor-pointer">
            <img 
              src="/media/logo_aitino.svg"
              alt="Logo gattino mago di AiTino"
              className="h-14 w-14 drop-shadow-lg"
            />
            <span 
              className="text-3xl font-extrabold tracking-widest"
              style={{ textShadow: '1px 1px 3px rgba(0,0,0,0.2)', fontFamily: 'Fredoka, sans-serif', fontWeight: '700' }}
            >
              AiTINO
            </span>
          </button>
           <button onClick={onMenuClick} className="p-2 rounded-full hover:bg-white/20 transition-colors" aria-label="Menu utente">
                <UserCircleIcon className="w-8 h-8"/>
            </button>
        </div>
      </div>
    </header>
  );
};
