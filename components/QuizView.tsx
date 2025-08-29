import React, { useState, useEffect, useRef } from 'react';
import html2canvas from 'html2canvas';
import type { QuizQuestion } from '../types';
import { Confetti } from './Confetti';
import { CheckCircle2Icon, XCircleIcon, ShareIcon } from './IconComponents';
import { analytics } from '../services/analytics';
import { logoAitino, aitinoBackchetta, aitinoLibro } from '../assets/images';

interface QuizViewProps {
  quiz: QuizQuestion[];
  sessionTitle?: string;
  studyTopic?: string;
}

interface QuestionAttempt {
  questionIndex: number;
  attempts: number;
  correctOnFirstTry: boolean;
}

export const QuizView: React.FC<QuizViewProps> = ({ quiz, sessionTitle, studyTopic }) => {
  const [currentQuestionIndex, setCurrentQuestionIndex] = useState(0);
  const [score, setScore] = useState(0);
  const [selectedAnswer, setSelectedAnswer] = useState<string | null>(null);
  const [feedback, setFeedback] = useState<'correct' | 'incorrect' | null>(null);
  const [showConfetti, setShowConfetti] = useState(false);
  const [quizComplete, setQuizComplete] = useState(false);
  const [showExplanation, setShowExplanation] = useState(false);
  const [questionAttempts, setQuestionAttempts] = useState<QuestionAttempt[]>([]);
  const [incorrectQuestions, setIncorrectQuestions] = useState<number[]>([]);
  const [isRetryPhase, setIsRetryPhase] = useState(false);
  const [currentRetryIndex, setCurrentRetryIndex] = useState(0);
  const resultRef = useRef<HTMLDivElement>(null);

  const actualQuestionIndex = isRetryPhase ? incorrectQuestions[currentRetryIndex] : currentQuestionIndex;
  const currentQuestion = quiz[actualQuestionIndex];
  const totalQuestions = quiz.length;
  const currentDisplayIndex = isRetryPhase ? `Ripasso ${currentRetryIndex + 1}/${incorrectQuestions.length}` : `${currentQuestionIndex + 1}/${totalQuestions}`;

  // Scroll to top when component mounts and track quiz start
  useEffect(() => {
    setTimeout(() => {
      window.scrollTo({ top: 0, behavior: 'smooth' });
    }, 150);
    
    // Track quiz start
    analytics.trackQuizStart(quiz.length);
  }, []);

  // Scroll to top when question changes
  useEffect(() => {
    if (currentQuestionIndex > 0) {
      window.scrollTo({ top: 0, behavior: 'smooth' });
    }
  }, [currentQuestionIndex]);

  // Rimosso useEffect automatico per permettere la gestione manuale delle spiegazioni

  const handleAnswer = (answer: string) => {
    if (feedback) return;
    
    setSelectedAnswer(answer);
    
    const actualQuestionIndex = isRetryPhase ? incorrectQuestions[currentRetryIndex] : currentQuestionIndex;
    const isCorrect = answer === quiz[actualQuestionIndex].answer;
    
    // Aggiorna i tentativi per questa domanda
    const existingAttempt = questionAttempts.find(qa => qa.questionIndex === actualQuestionIndex);
    if (existingAttempt) {
      existingAttempt.attempts += 1;
    } else {
      setQuestionAttempts(prev => [...prev, {
        questionIndex: actualQuestionIndex,
        attempts: 1,
        correctOnFirstTry: isCorrect
      }]);
    }
    
    if (isCorrect) {
      setFeedback('correct');
      if (!isRetryPhase) {
        setScore(prev => prev + 1);
      }
      setShowConfetti(true);
      setTimeout(() => setShowConfetti(false), 2000);
      
      // Track correct answer
      analytics.trackQuizAnswer(actualQuestionIndex + 1, answer, true, existingAttempt ? existingAttempt.attempts + 1 : 1);
      
      // Per risposte corrette, avanza automaticamente dopo un breve delay
      setTimeout(() => {
        if (isRetryPhase) {
          // Rimuovi la domanda dalla lista delle sbagliate
          setIncorrectQuestions(prev => prev.filter((_, index) => index !== currentRetryIndex));
          
          // Se non ci sono più domande sbagliate, termina il quiz
          if (incorrectQuestions.length === 1) {
            setQuizComplete(true);
            const firstAttemptScore = questionAttempts.filter(qa => qa.correctOnFirstTry).length;
            analytics.trackQuizComplete(firstAttemptScore, quiz.length);
            return;
          }
          
          // Vai alla prossima domanda sbagliata
          if (currentRetryIndex >= incorrectQuestions.length - 1) {
            setCurrentRetryIndex(0);
          }
        } else {
          // Modalità normale - vai alla prossima domanda
          if (currentQuestionIndex < quiz.length - 1) {
            setCurrentQuestionIndex(currentQuestionIndex + 1);
          } else {
            // Fine del quiz
            setQuizComplete(true);
            const firstAttemptScore = questionAttempts.filter(qa => qa.correctOnFirstTry).length;
            analytics.trackQuizComplete(firstAttemptScore, quiz.length);
            return;
          }
        }
        
        // Reset dello stato per la prossima domanda
        setSelectedAnswer(null);
        setFeedback(null);
        
        // Scroll automatico all'inizio
        window.scrollTo({ top: 0, behavior: 'smooth' });
      }, 1500); // Delay di 1.5 secondi per mostrare i coriandoli
      
    } else {
      setFeedback('incorrect');
      if (!isRetryPhase) {
        // Aggiungi alla lista delle domande sbagliate
        setIncorrectQuestions(prev => [...prev, actualQuestionIndex]);
      }
      
      // Track incorrect answer
      analytics.trackQuizAnswer(actualQuestionIndex + 1, answer, false, existingAttempt ? existingAttempt.attempts + 1 : 1);
      
      // Mostra la spiegazione solo se la risposta è sbagliata
      setShowExplanation(true);
      
      // Scroll automatico all'inizio dopo aver scelto una risposta
      setTimeout(() => {
        window.scrollTo({ top: 0, behavior: 'smooth' });
      }, 100);
    }
  };

  const handleNextAfterExplanation = () => {
    setShowExplanation(false);
    setSelectedAnswer(null);
    setFeedback(null);
    
    // Scroll automatico all'inizio dopo aver proseguito dalla spiegazione
    setTimeout(() => {
      window.scrollTo({ top: 0, behavior: 'smooth' });
    }, 100);
    
    const actualQuestionIndex = isRetryPhase ? incorrectQuestions[currentRetryIndex] : currentQuestionIndex;
    const isCorrect = selectedAnswer === quiz[actualQuestionIndex].answer;
    
    if (isCorrect) {
      // Se la risposta è corretta, vai alla prossima domanda
      if (isRetryPhase) {
        // Rimuovi la domanda dalla lista delle sbagliate
        setIncorrectQuestions(prev => prev.filter((_, index) => index !== currentRetryIndex));
        
        // Se non ci sono più domande sbagliate, termina il quiz
        if (incorrectQuestions.length === 1) {
          setQuizComplete(true);
          // Track quiz completion
          const firstAttemptScore = questionAttempts.filter(qa => qa.correctOnFirstTry).length;
          analytics.trackQuizComplete(firstAttemptScore, quiz.length);
          return;
        }
        
        // Vai alla prossima domanda sbagliata
        if (currentRetryIndex >= incorrectQuestions.length - 1) {
          setCurrentRetryIndex(0);
        }
      } else {
        // Modalità normale - vai alla prossima domanda
        if (currentQuestionIndex < quiz.length - 1) {
          setCurrentQuestionIndex(currentQuestionIndex + 1);
        } else {
          // Fine del quiz - termina sempre senza riavvio automatico
          setQuizComplete(true);
          // Track quiz completion
          const firstAttemptScore = questionAttempts.filter(qa => qa.correctOnFirstTry).length;
          analytics.trackQuizComplete(firstAttemptScore, quiz.length);
        }
      }
    } else {
      // Se la risposta è sbagliata, rimani sulla stessa domanda per riprovarla subito
      // Non fare nulla - la domanda rimane la stessa
    }
  };
  
  const handleRestart = () => {
    setCurrentQuestionIndex(0);
    setScore(0);
    setSelectedAnswer(null);
    setFeedback(null);
    setQuizComplete(false);
    setShowExplanation(false);
    setQuestionAttempts([]);
    setIncorrectQuestions([]);
    setIsRetryPhase(false);
    setCurrentRetryIndex(0);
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
  
  const createShareImage = (firstAttemptScore: number, totalQuestions: number, percentage: number) => {
    const emoji = getResultEmoji(percentage);
    
    // Genera messaggio giocoso per l'SVG
    const getPlayfulSVGMessage = () => {
      if (studyTopic) {
        const messages = [
          `Ho studiato ${studyTopic} e ora sono un genio! 🧠✨`,
          `${studyTopic}? Fatto! Prossimo obiettivo: conquistare il mondo! 🌍🚀`,
          `Appena finito di studiare ${studyTopic} con AiTino! 📚💪`,
          `${studyTopic} ✅ Cervello potenziato al massimo! 🧠⚡`,
          `Studio completato: ${studyTopic}! Chi ha detto che imparare è noioso? 😎📖`
        ];
        return messages[Math.floor(Math.random() * messages.length)];
      }
      return "Ho appena completato un quiz con AiTino! 🎯📚";
    };
    
    const playfulMessage = getPlayfulSVGMessage();
    
    const svgContent = `
      <svg width="400" height="650" viewBox="0 0 400 650" xmlns="http://www.w3.org/2000/svg">
        <!-- Background gradient con colori AiTino -->
        <defs>
          <linearGradient id="bgGradient" x1="0%" y1="0%" x2="0%" y2="100%">
            <stop offset="0%" style="stop-color:#664EA9;stop-opacity:1" />
            <stop offset="50%" style="stop-color:#423B6B;stop-opacity:1" />
            <stop offset="100%" style="stop-color:#2B2758;stop-opacity:1" />
          </linearGradient>
          <linearGradient id="scoreGradient" x1="0%" y1="0%" x2="100%" y2="100%">
            <stop offset="0%" style="stop-color:#FEC703;stop-opacity:1" />
            <stop offset="100%" style="stop-color:#E9939F;stop-opacity:1" />
          </linearGradient>
          <filter id="shadow" x="-20%" y="-20%" width="140%" height="140%">
            <feDropShadow dx="0" dy="4" stdDeviation="8" flood-color="rgba(0,0,0,0.3)"/>
          </filter>
          <filter id="glow" x="-50%" y="-50%" width="200%" height="200%">
            <feGaussianBlur stdDeviation="3" result="coloredBlur"/>
            <feMerge> 
              <feMergeNode in="coloredBlur"/>
              <feMergeNode in="SourceGraphic"/> 
            </feMerge>
          </filter>
        </defs>
        
        <!-- Background -->
        <rect width="400" height="650" fill="url(#bgGradient)"/>
        
        <!-- Stelle decorative con colori AiTino -->
        <g fill="#FEC703" opacity="0.8">
          <path d="M80 60 L85 70 L95 70 L87 77 L90 87 L80 82 L70 87 L73 77 L65 70 L75 70 Z"/>
          <path d="M320 80 L323 85 L328 85 L324 88 L326 93 L320 91 L314 93 L316 88 L312 85 L317 85 Z"/>
          <path d="M60 530 L63 535 L68 535 L64 538 L66 543 L60 541 L54 543 L56 538 L52 535 L57 535 Z"/>
          <path d="M340 550 L345 560 L355 560 L347 567 L350 577 L340 572 L330 577 L333 567 L325 560 L335 560 Z"/>
        </g>
        
        <!-- Elementi decorativi colorati -->
        <circle cx="50" cy="120" r="25" fill="#E9939F" opacity="0.6"/>
        <circle cx="350" cy="180" r="18" fill="#FEC703" opacity="0.7"/>
        <circle cx="90" cy="570" r="20" fill="#ECEAE8" opacity="0.5"/>
        
        <!-- Logo AiTino e brand -->
        <g transform="translate(200, 50)">
          <!-- Logo AiTino stilizzato -->
          <g transform="translate(-30, -25) scale(0.3)">
            <ellipse cx="100" cy="80" rx="60" ry="45" fill="#664EA9"/>
            <ellipse cx="85" cy="70" rx="8" ry="12" fill="#110F22"/>
            <ellipse cx="115" cy="70" rx="8" ry="12" fill="#110F22"/>
            <path d="M75 90 Q100 105 125 90" stroke="#110F22" stroke-width="3" fill="none"/>
            <!-- Cappello magico -->
            <polygon points="50,50 150,50 135,25 65,25" fill="#FEC703"/>
            <circle cx="100" cy="35" r="4" fill="#E9939F"/>
          </g>
          <!-- Brand name -->
          <text x="30" y="0" text-anchor="middle" fill="white" font-family="Arial, sans-serif" font-size="24" font-weight="bold">
            AiTINO
          </text>
        </g>
        
        ${sessionTitle ? `
        <!-- Titolo della sessione -->
        <rect x="30" y="120" width="340" height="50" rx="15" fill="rgba(255,255,255,0.15)" filter="url(#shadow)"/>
        <text x="200" y="140" text-anchor="middle" font-family="Arial, sans-serif" font-size="14" font-weight="bold" fill="white" opacity="0.9">Sessione di Studio:</text>
        <text x="200" y="160" text-anchor="middle" font-family="Arial, sans-serif" font-size="16" font-weight="bold" fill="#FEC703" filter="url(#glow)">
          ${sessionTitle.length > 45 ? sessionTitle.substring(0, 42) + '...' : sessionTitle}
        </text>
        ` : ''}
        
        <!-- Main content card -->
        <rect x="30" y="${sessionTitle ? '190' : '160'}" width="340" height="320" rx="25" fill="white" filter="url(#shadow)"/>
        
        <!-- Decorazione interna -->
        <rect x="40" y="${sessionTitle ? '200' : '170'}" width="320" height="4" rx="2" fill="#FEC703"/>
        
        <!-- Header -->
        <text x="200" y="${sessionTitle ? '240' : '210'}" text-anchor="middle" font-family="Arial, sans-serif" font-size="26" font-weight="bold" fill="#664EA9" filter="url(#glow)">Quiz Completato!</text>
        <text x="200" y="${sessionTitle ? '270' : '240'}" text-anchor="middle" font-family="Arial, sans-serif" font-size="36">${emoji}</text>
        
        <!-- Score -->
        <text x="200" y="${sessionTitle ? '300' : '270'}" text-anchor="middle" font-family="Arial, sans-serif" font-size="16" fill="#423B6B">Il tuo punteggio finale è:</text>
        <text x="200" y="${sessionTitle ? '350' : '320'}" text-anchor="middle" font-family="Arial, sans-serif" font-size="52" font-weight="bold" fill="url(#scoreGradient)">${firstAttemptScore} / ${totalQuestions}</text>
        <text x="200" y="${sessionTitle ? '380' : '350'}" text-anchor="middle" font-family="Arial, sans-serif" font-size="24" font-weight="bold" fill="url(#scoreGradient)">(${percentage}%)</text>
        
        <!-- Linea separatrice decorativa -->
        <line x1="60" y1="${sessionTitle ? '400' : '370'}" x2="340" y2="${sessionTitle ? '400' : '370'}" stroke="#E9939F" stroke-width="2" opacity="0.6"/>
        
        <!-- Stats con icone colorate -->
        <g fill="#2B2758" font-family="Arial, sans-serif" font-size="12">
          <circle cx="80" cy="${sessionTitle ? '425' : '395'}" r="3" fill="#FEC703"/>
          <text x="95" y="${sessionTitle ? '430' : '400'}">${firstAttemptScore} risposte corrette al primo tentativo</text>
          
          ${totalQuestions - firstAttemptScore > 0 ? `
          <circle cx="80" cy="${sessionTitle ? '445' : '415'}" r="3" fill="#E9939F"/>
          <text x="95" y="${sessionTitle ? '450' : '420'}">${totalQuestions - firstAttemptScore} domande ripetute fino alla risposta corretta</text>
          ` : ''}
          
          <circle cx="80" cy="${sessionTitle ? '465' : '435'}" r="3" fill="#664EA9"/>
          <text x="95" y="${sessionTitle ? '470' : '440'}">Totale domande: ${totalQuestions}</text>
        </g>
        
        <!-- Messaggio giocoso personalizzato con sfondo colorato -->
        <rect x="30" y="${sessionTitle ? '490' : '460'}" width="340" height="40" rx="20" fill="#E9939F" opacity="0.9"/>
        <text x="200" y="${sessionTitle ? '515' : '485'}" text-anchor="middle" fill="white" font-family="Arial, sans-serif" font-size="12" font-weight="bold">
          ${playfulMessage.length > 60 ? playfulMessage.substring(0, 57) + '...' : playfulMessage}
        </text>
        
        <!-- Brand AiTino -->
        <g transform="translate(200, ${sessionTitle ? '560' : '530'})">
          <rect x="-90" y="-20" width="180" height="40" rx="20" fill="rgba(255,255,255,0.2)"/>
          <!-- Logo AiTino -->
          <g transform="translate(-80, -10) scale(0.2)">
            <ellipse cx="60" cy="50" rx="40" ry="30" fill="#664EA9"/>
            <ellipse cx="50" cy="42" rx="5" ry="7" fill="#110F22"/>
            <ellipse cx="70" cy="42" rx="5" ry="7" fill="#110F22"/>
            <path d="M42 55 Q60 65 78 55" stroke="#110F22" stroke-width="2" fill="none"/>
            <!-- Cappello magico -->
            <polygon points="30,30 90,30 80,15 40,15" fill="#FEC703"/>
            <circle cx="60" cy="20" r="2" fill="#E9939F"/>
          </g>
          <text x="15" y="0" text-anchor="middle" fill="white" font-family="Arial, sans-serif" font-size="20" font-weight="bold">
            AiTINO
          </text>
        </g>
        
        <!-- Frase promozionale -->
        <text x="200" y="${sessionTitle ? '600' : '570'}" text-anchor="middle" fill="white" font-family="Arial, sans-serif" font-size="10" opacity="0.9">
          Studia con Aitino e diventa un genio anche tu
        </text>
        <text x="200" y="${sessionTitle ? '615' : '585'}" text-anchor="middle" fill="white" font-family="Arial, sans-serif" font-size="10" font-weight="bold" opacity="0.9">
          www.aitino.it
        </text>
      </svg>
    `;
    
    return svgContent;
  };

  const handleShare = async () => {
    try {
        const firstAttemptScore = questionAttempts.filter(qa => qa.correctOnFirstTry).length;
        const percentage = Math.round((firstAttemptScore / quiz.length) * 100);
        
        const svgContent = createShareImage(firstAttemptScore, quiz.length, percentage);
        const svgBlob = new Blob([svgContent], { type: 'image/svg+xml' });
        
        // Convert SVG to PNG for better compatibility
        const canvas = document.createElement('canvas');
        const ctx = canvas.getContext('2d');
        const img = new Image();
        
        canvas.width = 400;
        canvas.height = 650;
        
        const svgUrl = URL.createObjectURL(svgBlob);
        
        img.onload = async () => {
            ctx?.drawImage(img, 0, 0);
            URL.revokeObjectURL(svgUrl);
            
            const pngBlob = await new Promise<Blob | null>(resolve => canvas.toBlob(resolve, 'image/png'));
            
            if (!pngBlob) {
                alert("Impossibile creare l'immagine del risultato.");
                return;
            }

            const file = new File([pngBlob], 'risultato-quiz-aitino.png', { type: 'image/png' });
            
            let shareText = '';
            if (percentage >= 90) {
                shareText = `Maestro Stratega! 🧠 Ho totalizzato un punteggio di ${firstAttemptScore} su ${quiz.length} su AiTino! Chi può battermi? 😎`;
            } else if (percentage >= 75) {
                shareText = `Punteggio stellare! ✨ Ho ottenuto ${firstAttemptScore} su ${quiz.length} su AiTino! La conoscenza è potere! 💪`;
            } else {
                shareText = `Niente male! Ho raggiunto ${firstAttemptScore} su ${quiz.length} su AiTino. Prossima volta punto al massimo! 🚀`;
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
                // Fallback: download the image
                const link = document.createElement('a');
                link.download = 'risultato-quiz-aitino.png';
                link.href = URL.createObjectURL(pngBlob);
                link.click();
                URL.revokeObjectURL(link.href);
            }
        };
        
        img.src = svgUrl;
        
    } catch (error) {
        console.error('Errore nella condivisione:', error);
        alert('Impossibile condividere il risultato. La funzione potrebbe non essere supportata su questo browser.');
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
    const firstAttemptScore = questionAttempts.filter(qa => qa.correctOnFirstTry).length;
    const percentage = Math.round((firstAttemptScore / quiz.length) * 100);
    const emoji = getResultEmoji(percentage);
    
    // Genera un messaggio giocoso basato sull'argomento di studio
    const getPlayfulMessage = () => {
      if (studyTopic) {
        const messages = [
          `Ho studiato ${studyTopic} e ora sono un genio! 🧠✨`,
          `${studyTopic}? Fatto! Prossimo obiettivo: conquistare il mondo! 🌍🚀`,
          `Appena finito di studiare ${studyTopic} con AiTino! 📚💪`,
          `${studyTopic} ✅ Cervello potenziato al massimo! 🧠⚡`,
          `Studio completato: ${studyTopic}! Chi ha detto che imparare è noioso? 😎📖`
        ];
        return messages[Math.floor(Math.random() * messages.length)];
      }
      return "Ho appena completato un quiz con AiTino! 🎯📚";
    };
    
    return (
      <div className="flex flex-col items-center justify-center h-full">
        <div ref={resultRef} className="text-center animate-fade-in flex flex-col items-center justify-center p-6 bg-gradient-to-br from-slate-50 to-slate-100 rounded-2xl shadow-lg w-full max-w-lg">
            {/* Logo grande in alto */}
            <div className="mb-4">
                <img 
                  src={logoAitino}
                  alt="Logo AiTino"
                  className="w-20 h-20 object-contain mx-auto"
                />
                <span className="block font-bold text-2xl tracking-wider text-slate-700 mt-2" style={{ fontFamily: 'Fredoka, sans-serif', fontWeight: '700' }}>AiTINO</span>
            </div>
            
            <h3 className="text-2xl font-extrabold text-slate-800 mb-3">Quiz Completato! {emoji}</h3>
            
            <p data-testid="quiz-score" className="text-5xl font-extrabold bg-gradient-to-br from-green-400 to-teal-500 bg-clip-text text-transparent mb-2">{firstAttemptScore} / {quiz.length}</p>
            <p data-testid="quiz-percentage" className="text-xl font-bold bg-gradient-to-br from-green-400 to-teal-500 bg-clip-text text-transparent mb-4">({percentage}%)</p>
            
            {/* Messaggio giocoso con argomento */}
            <div className="bg-gradient-to-r from-purple-100 to-pink-100 rounded-xl p-4 mb-4 border-2 border-purple-200">
                <p className="text-lg font-semibold text-purple-800 leading-relaxed">
                    {getPlayfulMessage()}
                </p>
            </div>
            
            <p className="text-xs text-slate-400 mt-2 border-t border-slate-200 pt-2">
              Studia con Aitino e diventa un genio anche tu - www.aitino.it
            </p>
        </div>
        <div className="flex items-center gap-4 mt-4">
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

  // Mostra la schermata di spiegazione invece delle domande (solo per risposte sbagliate)
  if (showExplanation) {
    return (
      <div className="relative animate-fade-in p-3 md:p-4">
        <Confetti fire={showConfetti} />
        <div className="mb-3">
          <div className="text-center mb-4">
            <div className="text-sm text-gray-500 mb-2">
              {isRetryPhase ? (
                <span className="text-orange-600 font-medium">
                  🔄 {currentDisplayIndex} - Ripasso domande sbagliate
                </span>
              ) : (
                `Domanda ${currentDisplayIndex}`
              )}
            </div>
            {!isRetryPhase && (
              <div className="w-full bg-gray-200 rounded-full h-2">
                <div 
                  className="bg-gradient-to-r from-blue-500 to-purple-600 h-2 rounded-full transition-all duration-300"
                  style={{ width: `${((currentQuestionIndex + 1) / quiz.length) * 100}%` }}
                ></div>
              </div>
            )}
          </div>
          
          {/* Header della spiegazione */}
          <div className="text-center mb-4">
            <div className="text-4xl mb-2">🤔</div>
            <h3 className="text-xl font-bold mb-2 text-red-600">
              Risposta Sbagliata
            </h3>
            <p className="text-gray-600 text-sm">
              La risposta corretta è: <span className="font-semibold text-green-600">{currentQuestion.answer}</span>
            </p>
          </div>
          
          {/* Pulsante Riprova - SOPRA la spiegazione */}
          <div className="flex justify-center mb-4">
            <button
              onClick={handleNextAfterExplanation}
              className="px-6 py-3 bg-gradient-to-r from-blue-500 to-purple-600 text-white font-semibold rounded-xl hover:from-blue-600 hover:to-purple-700 transition-all duration-200 transform hover:scale-105 shadow-lg"
            >
              Riprova
            </button>
          </div>
          
          {/* Spiegazione */}
          <div className="mt-3 relative">
            <div className="bg-blue-50 border-2 border-blue-200 rounded-2xl p-4 shadow-lg mb-2 relative z-10">
              <h4 className="font-semibold text-blue-800 mb-2 flex items-center">
                <span className="mr-2">💡</span>
                Spiegazione
              </h4>
              <p className="text-blue-700 leading-relaxed text-sm">
                {currentQuestion.explanation}
              </p>
            </div>
            <div className="flex justify-start ml-4 -mt-2">
              <img 
                src={aitinoLibro} 
                alt="AiTino con libro" 
                className="w-12 h-12 object-contain relative z-20"
              />
            </div>
          </div>
        </div>
      </div>
    );
  }

  return (
    <div className="relative animate-fade-in p-3 md:p-4">
      <Confetti fire={showConfetti} />
      <div className="mb-3">
        <div className="text-center mb-4">
          <div className="text-sm text-gray-500 mb-2">
            {isRetryPhase ? (
              <span className="text-orange-600 font-medium">
                🔄 {currentDisplayIndex} - Ripasso domande sbagliate
              </span>
            ) : (
              `Domanda ${currentDisplayIndex}`
            )}
          </div>
          {!isRetryPhase && (
            <div className="w-full bg-gray-200 rounded-full h-2">
              <div 
                className="bg-gradient-to-r from-blue-500 to-purple-600 h-2 rounded-full transition-all duration-300"
                style={{ width: `${((currentQuestionIndex + 1) / quiz.length) * 100}%` }}
              ></div>
            </div>
          )}
        </div>
        <div className="mt-3 relative">
          <div className="bg-white border-2 border-slate-200 rounded-2xl p-3 shadow-lg mb-2 relative z-10">
            <h4 className="text-base font-bold text-slate-800">{currentQuestion.question}</h4>
          </div>
          <div className="flex justify-start ml-4 -mt-2">
            <img 
              src={aitinoBackchetta} 
              alt="AiTino con bacchetta" 
              className="w-12 h-12 object-contain relative z-20"
            />
          </div>
        </div>
      </div>
      <div className="space-y-2">
        {currentQuestion.options.map((option) => (
          <button
            key={option}
            onClick={() => handleAnswer(option)}
            disabled={!!feedback}
            className={`w-full text-left p-3 rounded-lg transition-all duration-300 flex justify-between items-center ${getButtonClass(option)}`}
          >
            <span className="font-medium text-sm">{option}</span>
            {getIconForOption(option)}
          </button>
        ))}
      </div>
    </div>
  );
};