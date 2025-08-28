import React, { useState, useRef, useEffect } from 'react';
import type { ChatMessage } from '../types';
import { UserIcon, MistralIcon, SendIcon } from './IconComponents';
import { AudioPlayer } from './AudioPlayer';
import { logoAitino } from '../assets/images';

// Utility function to convert **text** to <strong>text</strong>
const convertMarkdownBold = (text: string): string => {
  return text.replace(/\*\*(.*?)\*\*/g, '<strong>$1</strong>');
};

interface ChatViewProps {
  messages: ChatMessage[];
  onSendMessage: (message: string) => void;
  isAnswering: boolean;
}

export const ChatView: React.FC<ChatViewProps> = ({ messages, onSendMessage, isAnswering }) => {
  const [input, setInput] = useState('');
  const messagesEndRef = useRef<HTMLDivElement>(null);

  const scrollToBottom = () => {
    messagesEndRef.current?.scrollIntoView({ behavior: 'smooth' });
  };

  useEffect(scrollToBottom, [messages]);

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    if (input.trim() && !isAnswering) {
      onSendMessage(input);
      setInput('');
    }
  };

  return (
    <div className="flex flex-col h-full animate-fade-in">
      {/* Titolo della chat - fuori dal contenitore */}
      <div className="mb-4 text-center px-4">
        <h2 className="text-2xl font-bold text-slate-800">
          Chiedi ad AiTINO
        </h2>
      </div>
      
      {/* Contenitore con bordi arrotondati solo per i messaggi */}
      <div className="flex-1 mx-4 mb-4 bg-white rounded-2xl border border-slate-200 shadow-sm overflow-hidden">
        <div className="h-full overflow-y-auto p-4 space-y-6">
          {messages.filter(msg => msg.role !== 'system').map((msg, index) => (
            <div key={index} className={`flex items-start gap-4 ${msg.role === 'user' ? 'justify-end' : 'justify-start'}`}>
              {msg.role === 'model' && (
                <div className="w-8 h-8 rounded-full bg-orange-100 flex items-center justify-center flex-shrink-0">
                    <img src={logoAitino} alt="AiTino" className="w-5 h-5"/>
                </div>
              )}
              <div className={`max-w-md ${msg.role === 'user' ? 'bg-green-500 text-white rounded-br-lg' : 'bg-slate-100 text-slate-700 rounded-bl-lg'} rounded-2xl`}>
                <div className="p-3">
                  <p 
                    className="text-sm leading-relaxed whitespace-pre-wrap"
                    dangerouslySetInnerHTML={{ __html: convertMarkdownBold(msg.text) }}
                  />
                </div>
                {msg.role === 'model' && (
                  <div className="px-3 pb-3">
                    <AudioPlayer text={msg.text} />
                  </div>
                )}
              </div>
               {msg.role === 'user' && (
                <div className="w-8 h-8 rounded-full bg-slate-200 flex items-center justify-center flex-shrink-0">
                    <UserIcon className="w-5 h-5 text-slate-600"/>
                </div>
              )}
            </div>
          ))}
          {isAnswering && messages[messages.length-1]?.role === 'user' && (
               <div className="flex items-start gap-4 justify-start">
                   <div className="w-8 h-8 rounded-full bg-orange-100 flex items-center justify-center flex-shrink-0">
                       <img src={logoAitino} alt="AiTino" className="w-5 h-5"/>
                   </div>
                   <div className="max-w-md p-3 rounded-2xl bg-slate-100 text-slate-700 rounded-bl-lg">
                       <div className="flex items-center space-x-1">
                          <span className="h-2 w-2 bg-orange-500 rounded-full animate-bounce [animation-delay:-0.3s]"></span>
                          <span className="h-2 w-2 bg-orange-500 rounded-full animate-bounce [animation-delay:-0.15s]"></span>
                          <span className="h-2 w-2 bg-orange-500 rounded-full animate-bounce"></span>
                      </div>
                   </div>
               </div>
          )}
          <div ref={messagesEndRef} />
        </div>
      </div>
      
      {/* Campo di input - fuori dal contenitore, sempre visibile */}
      <div className="px-4 pb-4 bg-white border-t border-slate-200" style={{
        position: 'sticky',
        bottom: 0,
        zIndex: 10,
        paddingBottom: 'max(1rem, env(safe-area-inset-bottom))'
      }}>
        <form onSubmit={handleSubmit} className="flex items-center gap-2 pt-3">
          <input
            type="text"
            value={input}
            onChange={(e) => setInput(e.target.value)}
            placeholder="Fai una domanda per chiarimenti..."
            disabled={isAnswering}
            className="flex-grow w-full px-4 py-3 bg-slate-100 border border-transparent rounded-lg focus:outline-none focus:ring-2 focus:ring-teal-500 focus:border-transparent transition text-base"
            style={{ 
              fontSize: '16px', // Previene zoom su iOS
              WebkitAppearance: 'none', // Rimuove stili nativi iOS
              borderRadius: '8px' // Assicura bordi arrotondati consistenti
            }}
          />
          <button
            type="submit"
            disabled={!input.trim() || isAnswering}
            className="p-3 rounded-lg bg-teal-500 text-white hover:bg-teal-600 disabled:bg-teal-300 disabled:cursor-not-allowed transition-colors focus:outline-none focus:ring-2 focus:ring-offset-2 focus:ring-teal-500 flex-shrink-0"
          >
            <SendIcon className="w-5 h-5" />
          </button>
        </form>
      </div>
    </div>
  );
};