import React, { useState, useEffect } from 'react';

interface PromptModalProps {
    isOpen: boolean;
    title: string;
    message: React.ReactNode;
    defaultValue?: string;
    confirmText?: string;
    cancelText?: string;
    onConfirm: (value: string) => void;
    onCancel: () => void;
}

export const PromptModal: React.FC<PromptModalProps> = ({ 
    isOpen, 
    title, 
    message, 
    defaultValue = '',
    confirmText = "Conferma", 
    cancelText = "Annulla", 
    onConfirm, 
    onCancel
}) => {
    const [inputValue, setInputValue] = useState('');

    useEffect(() => {
        if (isOpen) {
            setInputValue(defaultValue); // Use default value on open
        }
    }, [isOpen, defaultValue]);

    if (!isOpen) return null;

    const handleConfirm = () => {
        onConfirm(inputValue);
    };

    const handleFormSubmit = (e: React.FormEvent) => {
        e.preventDefault();
        handleConfirm();
    };

    return (
        <div 
            className="fixed inset-0 bg-black/60 z-[100] flex items-center justify-center p-4 animate-fade-in-fast" 
            aria-modal="true" 
            role="dialog"
            onClick={onCancel}
        >
            <div 
                className="bg-white rounded-2xl shadow-xl w-full max-w-md p-6"
                onClick={e => e.stopPropagation()} // Prevent closing when clicking inside
            >
                <form onSubmit={handleFormSubmit}>
                    <h3 className="text-xl font-bold text-slate-800 mb-2">{title}</h3>
                    <div className="text-slate-600 mb-4">{message}</div>
                    <input
                        type="text"
                        value={inputValue}
                        onChange={(e) => setInputValue(e.target.value)}
                        className="w-full px-3 py-2 border border-slate-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-teal-500"
                        autoFocus
                    />
                    <div className="flex justify-end gap-3 mt-6">
                        <button 
                            type="button"
                            onClick={onCancel} 
                            className="px-5 py-2 bg-slate-100 text-slate-700 font-semibold rounded-lg hover:bg-slate-200 transition"
                        >
                            {cancelText}
                        </button>
                        <button 
                            type="submit"
                            disabled={!inputValue.trim()}
                            className="px-5 py-2 bg-teal-500 text-white font-semibold rounded-lg transition hover:bg-teal-600 disabled:bg-teal-300 disabled:cursor-not-allowed"
                        >
                            {confirmText}
                        </button>
                    </div>
                </form>
            </div>
        </div>
    );
};
