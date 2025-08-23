import React, { useState, useRef, useEffect } from 'react';
import type { ChatMessage } from '../types';
import { UserIcon, MistralIcon, SendIcon } from './IconComponents';
import { AudioPlayer } from './AudioPlayer';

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
    <div className="flex flex-col animate-fade-in" style={{height: 'calc(100vh - 200px)', minHeight: '400px'}}>
      {/* Titolo della chat */}
      <div className="mb-4 text-center">
        <h2 className="text-2xl font-bold text-slate-800">
          Chiedi ad AiTINO
        </h2>
      </div>
      <div className="flex-grow overflow-y-auto pr-4 -mr-4 space-y-6">
        {messages.filter(msg => msg.role !== 'system').map((msg, index) => (
          <div key={index} className={`flex items-start gap-4 ${msg.role === 'user' ? 'justify-end' : 'justify-start'}`}>
            {msg.role === 'model' && (
              <div className="w-8 h-8 rounded-full bg-orange-100 flex items-center justify-center flex-shrink-0">
                  <img src="/media/logo_aitino.svg" alt="AiTino" className="w-5 h-5"/>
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
                     <img src="/media/logo_aitino.svg" alt="AiTino" className="w-5 h-5"/>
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
      <div className="pt-4">
        <form onSubmit={handleSubmit} className="flex items-center gap-2">
          <input
            type="text"
            value={input}
            onChange={(e) => setInput(e.target.value)}
            placeholder="Fai una domanda per chiarimenti..."
            disabled={isAnswering}
            className="flex-grow w-full px-4 py-2 bg-slate-100 border border-transparent rounded-lg focus:outline-none focus:ring-2 focus:ring-teal-500 focus:border-transparent transition"
          />
          <button
            type="submit"
            disabled={!input.trim() || isAnswering}
            className="p-2 rounded-lg bg-teal-500 text-white hover:bg-teal-600 disabled:bg-teal-300 disabled:cursor-not-allowed transition-colors focus:outline-none focus:ring-2 focus:ring-offset-2 focus:ring-teal-500"
          >
            <SendIcon className="w-5 h-5" />
          </button>
        </form>
      </div>
    </div>
  );
};