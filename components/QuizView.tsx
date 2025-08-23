import React, { useState, useEffect, useRef } from 'react';
import html2canvas from 'html2canvas';
import type { QuizQuestion } from '../types';
import { Confetti } from './Confetti';
import { CheckCircle2Icon, XCircleIcon, ShareIcon } from './IconComponents';

interface QuizViewProps {
  quiz: QuizQuestion[];
}

export const QuizView: React.FC<QuizViewProps> = ({ quiz }) => {
  const [currentQuestionIndex, setCurrentQuestionIndex] = useState(0);
  const [score, setScore] = useState(0);
  const [selectedAnswer, setSelectedAnswer] = useState<string | null>(null);
  const [feedback, setFeedback] = useState<'correct' | 'incorrect' | null>(null);
  const [showConfetti, setShowConfetti] = useState(false);
  const [quizComplete, setQuizComplete] = useState(false);
  const resultRef = useRef<HTMLDivElement>(null);

  const currentQuestion = quiz[currentQuestionIndex];

  // Scroll to top when component mounts
  useEffect(() => {
    setTimeout(() => {
      window.scrollTo({ top: 0, behavior: 'smooth' });
    }, 150);
  }, []);

  // Scroll to top when question changes
  useEffect(() => {
    if (currentQuestionIndex > 0) {
      window.scrollTo({ top: 0, behavior: 'smooth' });
    }
  }, [currentQuestionIndex]);

  useEffect(() => {
    if (feedback) {
      const timer = setTimeout(() => {
        if (currentQuestionIndex < quiz.length - 1) {
          setCurrentQuestionIndex(prev => prev + 1);
          setSelectedAnswer(null);
          setFeedback(null);
        } else {
          setQuizComplete(true);
        }
      }, 1500);
      return () => clearTimeout(timer);
    }
  }, [feedback, currentQuestionIndex, quiz.length]);

  const handleAnswer = (option: string) => {
    if (feedback) return;

    setSelectedAnswer(option);
    if (option === currentQuestion.answer) {
      setFeedback('correct');
      setScore(prev => prev + 1);
      setShowConfetti(true);
      setTimeout(() => setShowConfetti(false), 2000);
    } else {
      setFeedback('incorrect');
    }
  };

  const handleRestart = () => {
    setCurrentQuestionIndex(0);
    setScore(0);
    setSelectedAnswer(null);
    setFeedback(null);
    setQuizComplete(false);
  };
  
  if (!quiz || quiz.length === 0) {
      return <p>Non sono state generate domande per questo quiz.</p>
  }
  
  const getResultEmoji = (percentage: number) => {
    if (percentage >= 90) return '🤩';
    if (percentage >= 75) return '🥳';
    if (percentage >= 60) return '😊';
    if (percentage >= 40) return '🤔';
    return '😭';
  }
  
  const handleShare = async () => {
    if (!resultRef.current) return;

    try {
        const canvas = await html2canvas(resultRef.current, {
            useCORS: true,
            backgroundColor: null,
            onclone: (clonedDoc: Document) => {
                const scoreEl = clonedDoc.querySelector<HTMLElement>('[data-testid="quiz-score"]');
                const percentageEl = clonedDoc.querySelector<HTMLElement>('[data-testid="quiz-percentage"]');
                
                const textElements = [scoreEl, percentageEl];
                
                textElements.forEach(el => {
                    if (el) {
                        el.classList.remove('bg-gradient-to-br', 'from-green-400', 'to-teal-500', 'bg-clip-text', 'text-transparent');
                        el.classList.add('text-teal-500');
                    }
                });
            }
        });
        const blob = await new Promise<Blob | null>(resolve => canvas.toBlob(resolve, 'image/png'));
        
        if (!blob) {
            alert("Impossibile creare lo screenshot del risultato.");
            return;
        }

        const file = new File([blob], 'risultato-quiz.png', { type: 'image/png' });
        
        const percentage = Math.round((score / quiz.length) * 100);
        let shareText = '';

        if (percentage >= 90) {
            shareText = `Maestro Stratega! 🧠 Ho totalizzato un punteggio di ${score} su ${quiz.length} su AiTino! Chi può battermi? 😎 #AiTino #QuizMaster`;
        } else if (percentage >= 75) {
            shareText = `Punteggio stellare! ✨ Ho ottenuto ${score} su ${quiz.length} su AiTino! La conoscenza è potere! 💪 #AiTino #Studying`;
        } else {
            shareText = `Niente male! Ho raggiunto ${score} su ${quiz.length} su AiTino. Prossima volta punto al massimo! 🚀 #AiTino #KeepLearning`;
        }

        if (navigator.share && navigator.canShare && navigator.canShare({ files: [file] })) {
            await navigator.share({
                title: 'Ho sfidato la conoscenza con AiTino!',
                text: shareText,
                files: [file],
            });
        } else if (navigator.share) {
             await navigator.share({
                title: 'Ho sfidato la conoscenza con AiTino!',
                text: shareText,
                url: window.location.href,
            });
        } else {
            throw new Error("API di condivisione non disponibile.");
        }
    } catch (error) {
        if ((error as DOMException).name !== 'AbortError') {
            console.error('Errore nella condivisione:', error);
            alert('Impossibile condividere il risultato. La funzione potrebbe non essere supportata su questo browser.');
        }
    }
  };

  const getButtonClass = (option: string) => {
    if (!feedback) {
      return 'bg-slate-100 hover:bg-slate-200';
    }
    if (option === currentQuestion.answer) {
      return 'bg-green-100 text-green-800 ring-2 ring-green-500';
    }
    if (option === selectedAnswer && option !== currentQuestion.answer) {
      return 'bg-red-100 text-red-800 ring-2 ring-red-500';
    }
    return 'bg-slate-100 opacity-60 cursor-not-allowed';
  };
  
  const getIconForOption = (option: string) => {
      if(!feedback) return null;
      if (option === currentQuestion.answer) {
          return <CheckCircle2Icon className="w-5 h-5 text-green-600" />;
      }
      if (option === selectedAnswer && option !== currentQuestion.answer) {
          return <XCircleIcon className="w-5 h-5 text-red-600" />;
      }
      return null;
  }

  if (quizComplete) {
    const percentage = Math.round((score / quiz.length) * 100);
    const emoji = getResultEmoji(percentage);
    return (
      <div className="flex flex-col items-center justify-center h-full">
        <div ref={resultRef} className="text-center animate-fade-in flex flex-col items-center justify-center p-6 bg-gradient-to-br from-slate-50 to-slate-100 rounded-2xl shadow-lg w-full max-w-md">
            <h3 className="text-3xl font-extrabold text-slate-800 mb-4">Quiz Completato! {emoji}</h3>
            <p className="text-lg text-slate-600 mb-2">Il tuo punteggio finale è:</p>
            <p data-testid="quiz-score" className="text-6xl font-extrabold bg-gradient-to-br from-green-400 to-teal-500 bg-clip-text text-transparent mb-2">{score} / {quiz.length}</p>
            <p data-testid="quiz-percentage" className="text-xl font-bold bg-gradient-to-br from-green-400 to-teal-500 bg-clip-text text-transparent mb-6">({percentage}%)</p>
            
            <div className="flex items-center gap-2 text-slate-500 mt-4 pt-4 border-t border-slate-200 w-full justify-center">
                <img 
                  src="https://i.ibb.co/7jZkC9v/wizard-cat-loader.png"
                  alt="Logo gattino mago di AiTino"
                  className="w-10 h-10 object-contain"
                />
                <span className="font-bold text-xl tracking-wider" style={{ fontFamily: 'Fredoka, sans-serif', fontWeight: '700' }}>AiTINO</span>
            </div>
        </div>
        <div className="flex items-center gap-4 mt-8">
            <button
                onClick={handleRestart}
                className="px-8 py-3 bg-gradient-to-br from-green-400 to-teal-500 text-white font-bold rounded-full shadow-xl shadow-green-500/30 hover:shadow-2xl hover:from-green-500 hover:to-teal-600 transition-all transform hover:-translate-y-1 focus:-translate-y-1"
            >
                Riprova il Quiz
            </button>
            <button
                onClick={handleShare}
                className="p-4 bg-slate-200 text-slate-700 font-bold rounded-full shadow-lg hover:bg-slate-300 transition-all transform hover:scale-105"
                aria-label="Condividi risultato"
            >
                <ShareIcon className="w-6 h-6" />
            </button>
        </div>
      </div>
    );
  }

  return (
    <div className="relative animate-fade-in p-4 md:p-6">
      <Confetti fire={showConfetti} />
      <div className="mb-4">
        <p className="text-sm font-semibold text-teal-600">Domanda {currentQuestionIndex + 1} di {quiz.length}</p>
        <div className="mt-4 relative">
          <div className="bg-white border-2 border-slate-200 rounded-2xl p-4 shadow-lg mb-2 relative z-10">
            <h4 className="text-xl font-bold text-slate-800">{currentQuestion.question}</h4>
          </div>
          <div className="flex justify-start ml-4 -mt-2">
            <img 
              src="/media/aitino_bacchetta.svg" 
              alt="AiTino con bacchetta" 
              className="w-16 h-16 object-contain relative z-0"
            />
          </div>
        </div>
      </div>
      <div className="space-y-3">
        {currentQuestion.options.map((option) => (
          <button
            key={option}
            onClick={() => handleAnswer(option)}
            disabled={!!feedback}
            className={`w-full text-left p-4 rounded-lg transition-all duration-300 flex justify-between items-center ${getButtonClass(option)}`}
          >
            <span className="font-medium">{option}</span>
            {getIconForOption(option)}
          </button>
        ))}
      </div>
    </div>
  );
};