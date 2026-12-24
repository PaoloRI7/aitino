import React from 'react';
import { LibraryIcon, InfoIcon, PlusCircleIcon, LogOutIcon, LogInIcon, UserPlusIcon, RotateCwIcon, SettingsIcon } from './IconComponents';
import { useAuth } from './AuthContext';

interface UserMenuProps {
    onNavigate: (view: 'library' | 'credits' | 'admin') => void;
    onNewSession: () => void;
    onAuthClick: (mode: 'login' | 'register') => void;
    onClose: () => void;
    onLogoutConfirm: () => void;
}

export const UserMenu: React.FC<UserMenuProps> = ({ onNavigate, onNewSession, onAuthClick, onClose, onLogoutConfirm }) => {
    const { user } = useAuth();
    
    const handleLogoutClick = () => {
        onLogoutConfirm();
        onClose();
    };

    const handleAppRefresh = () => {
        // Forza l'aggiornamento dell'app bypassando la cache
        window.location.reload();
        onClose();
    };

    return (
        <div className="fixed top-24 right-4 z-40 w-64 bg-white rounded-lg shadow-xl py-2 animate-fade-in-fast origin-top-right">
           {user ? (
                <>
                    <div className="px-4 py-3 border-b border-slate-100">
                        <p className="text-sm text-slate-500">Accesso come</p>
                        <p className="text-sm font-semibold text-slate-800 truncate">{user.email}</p>
                    </div>
                    <nav className="py-1">
                        <button onClick={onNewSession} className="flex items-center gap-3 w-full text-left px-4 py-2 text-sm text-slate-700 hover:bg-slate-100 transition-colors">
                            <PlusCircleIcon className="w-5 h-5 text-slate-500"/>
                            <span>Nuova Sessione</span>
                        </button>
                        <button onClick={() => onNavigate('library')} className="flex items-center gap-3 w-full text-left px-4 py-2 text-sm text-slate-700 hover:bg-slate-100 transition-colors">
                            <LibraryIcon className="w-5 h-5 text-slate-500"/>
                            <span>La mia Libreria</span>
                        </button>
                        <button onClick={() => onNavigate('credits')} className="flex items-center gap-3 w-full text-left px-4 py-2 text-sm text-slate-700 hover:bg-slate-100 transition-colors">
                            <InfoIcon className="w-5 h-5 text-slate-500"/>
                            <span>Crediti</span>
                        </button>
                        <button onClick={() => onNavigate('admin')} className="flex items-center gap-3 w-full text-left px-4 py-2 text-sm text-slate-700 hover:bg-slate-100 transition-colors">
                            <SettingsIcon className="w-5 h-5 text-slate-500"/>
                            <span>Impostazioni</span>
                        </button>
                        <button onClick={handleAppRefresh} className="flex items-center gap-3 w-full text-left px-4 py-2 text-sm text-slate-700 hover:bg-slate-100 transition-colors">
                            <RotateCwIcon className="w-5 h-5 text-slate-500"/>
                            <span>Aggiornamento</span>
                        </button>
                    </nav>
                    <div className="my-1 border-t border-slate-100" />
                    <button onClick={handleLogoutClick} className="flex items-center gap-3 w-full text-left px-4 py-2 text-sm text-red-600 hover:bg-red-50 transition-colors">
                        <LogOutIcon className="w-5 h-5 text-red-500"/>
                        <span>Esci</span>
                    </button>
                </>
           ) : (
                <nav className="py-1">
                    <button onClick={() => onAuthClick('login')} className="flex items-center gap-3 w-full text-left px-4 py-2 text-sm text-slate-700 hover:bg-slate-100 transition-colors">
                        <LogInIcon className="w-5 h-5 text-slate-500"/>
                        <span>Accedi</span>
                    </button>
                     <button onClick={() => onAuthClick('register')} className="flex items-center gap-3 w-full text-left px-4 py-2 text-sm text-slate-700 hover:bg-slate-100 transition-colors">
                        <UserPlusIcon className="w-5 h-5 text-slate-500"/>
                        <span>Registrati</span>
                    </button>
                    <div className="my-1 border-t border-slate-100" />
                    <button onClick={() => onNavigate('credits')} className="flex items-center gap-3 w-full text-left px-4 py-2 text-sm text-slate-700 hover:bg-slate-100 transition-colors">
                        <InfoIcon className="w-5 h-5 text-slate-500"/>
                        <span>Crediti</span>
                    </button>
                    <button onClick={() => onNavigate('admin')} className="flex items-center gap-3 w-full text-left px-4 py-2 text-sm text-slate-700 hover:bg-slate-100 transition-colors">
                        <SettingsIcon className="w-5 h-5 text-slate-500"/>
                        <span>Impostazioni</span>
                    </button>
                    <button onClick={handleAppRefresh} className="flex items-center gap-3 w-full text-left px-4 py-2 text-sm text-slate-700 hover:bg-slate-100 transition-colors">
                        <RotateCwIcon className="w-5 h-5 text-slate-500"/>
                        <span>Aggiornamento</span>
                    </button>
                </nav>
           )}
        </div>
    );
};
