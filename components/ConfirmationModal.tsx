import React from 'react';

interface ConfirmationModalProps {
    isOpen: boolean;
    title: string;
    message: React.ReactNode;
    confirmText?: string;
    cancelText?: string;
    onConfirm: () => void;
    onCancel: () => void;
    confirmButtonClass?: string;
}

export const ConfirmationModal: React.FC<ConfirmationModalProps> = ({ 
    isOpen, 
    title, 
    message, 
    confirmText = "Conferma", 
    cancelText = "Annulla", 
    onConfirm, 
    onCancel,
    confirmButtonClass = "bg-red-500 hover:bg-red-600"
}) => {
    if (!isOpen) return null;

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
                <h3 className="text-xl font-bold text-slate-800 mb-2">{title}</h3>
                <div className="text-slate-600 mb-6">{message}</div>
                <div className="flex justify-end gap-3">
                    <button 
                        onClick={onCancel} 
                        className="px-5 py-2 bg-slate-100 text-slate-700 font-semibold rounded-lg hover:bg-slate-200 transition"
                    >
                        {cancelText}
                    </button>
                    <button 
                        onClick={onConfirm} 
                        className={`px-5 py-2 text-white font-semibold rounded-lg transition ${confirmButtonClass}`}
                    >
                        {confirmText}
                    </button>
                </div>
            </div>
        </div>
    );
};
