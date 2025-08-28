import React from 'react';
import { BookOpenIcon, MessageSquareIcon, LayersIcon, HelpCircleIcon } from './IconComponents';

export type ActiveTab = 'summary' | 'flashcards' | 'quiz' | 'qa';

interface TabConfig {
    id: ActiveTab;
    icon: React.FC<React.SVGProps<SVGSVGElement>>;
    label: string;
}

const tabConfig: TabConfig[] = [
    { id: 'summary', icon: BookOpenIcon, label: 'Riassunto' },
    { id: 'flashcards', icon: LayersIcon, label: 'Carte' },
    { id: 'quiz', icon: HelpCircleIcon, label: 'Quiz' },
    { id: 'qa', icon: MessageSquareIcon, label: 'D&R' },
];

interface BottomNavBarProps {
  activeTab: ActiveTab;
  setActiveTab: (tab: ActiveTab) => void;
  isStudyView: boolean;
}

export const BottomNavBar: React.FC<BottomNavBarProps> = ({ activeTab, setActiveTab, isStudyView }) => {
  return (
    <div className="fixed bottom-0 left-0 right-0 h-20 bg-white border-t border-slate-200 shadow-[0_-5px_20px_-5px_rgba(0,0,0,0.05)] z-50">
        <nav className="container mx-auto h-full flex justify-around items-center px-2">
          {tabConfig.map(({ id, icon: Icon, label }) => {
            const isDisabled = !isStudyView;
            return (
                <button
                key={id}
                onClick={() => {
                  setActiveTab(id);
                  // Scroll to top when changing tabs with a small delay
                  setTimeout(() => {
                    window.scrollTo({ top: 0, behavior: 'smooth' });
                  }, 100);
                }}
                disabled={isDisabled}
                className={`flex flex-col items-center justify-center gap-1 w-20 h-full transition-colors duration-200 outline-none rounded-lg relative ${
                    activeTab === id && !isDisabled
                    ? 'text-teal-600'
                    : isDisabled 
                    ? 'text-slate-400 cursor-not-allowed'
                    : 'text-slate-500 hover:text-teal-700'
                }`}
                >
                <Icon className="w-6 h-6" />
                <span className="text-xs font-bold">{label}</span>
                {activeTab === id && !isDisabled && (
                    <div className="w-8 h-1 bg-teal-500 rounded-full absolute top-0"></div>
                )}
                </button>
            )
          })}
        </nav>
      </div>
  );
};
