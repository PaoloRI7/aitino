import React from 'react';
import type { StudyContent, ChatMessage } from '../types';
import { SummaryView } from './SummaryView';
import { FlashcardView } from './FlashcardView';
import { ChatView } from './ChatView';
import { QuizView } from './QuizView';
import { ActiveTab } from './BottomNavBar';


interface StudyAidsProps {
  allowAudio: boolean;
  content: StudyContent;
  activeTab: ActiveTab;
  chatHistory: ChatMessage[];
  onSendMessage: (message: string) => void;
  isAnswering: boolean;
  onUpdateSummary: (html: string) => void;
  sessionTitle?: string;
}

export const StudyAids: React.FC<StudyAidsProps> = ({ 
  content, 
  allowAudio,
  activeTab, 
  chatHistory, 
  onSendMessage, 
  isAnswering, 
  onUpdateSummary,
  sessionTitle
}) => {

  const renderContent = () => {
    switch (activeTab) {
      case 'summary':
        return <SummaryView 
                  summary={content.summary} 
                  allowAudio={allowAudio}
                  summaryHtml={content.summaryHtml} 
                  keyPoints={content.keyPoints} 
                  onUpdateSummary={onUpdateSummary}
                  audioUrl={content.audioUrl}
               />;
      case 'flashcards':
        return <FlashcardView flashcards={content.flashcards} />;
      case 'quiz':
        return <QuizView 
        quiz={content.quiz} 
        sessionTitle={sessionTitle}
        studyTopic={content.summary ? content.summary.split('.')[0] : undefined}
      />;
      case 'qa':
        return <ChatView messages={chatHistory} onSendMessage={onSendMessage} isAnswering={isAnswering} />;
      default:
        return null;
    }
  };

  return (
    <div className="h-full w-full overflow-y-auto overflow-x-hidden">
      {renderContent()}
    </div>
  );
};
