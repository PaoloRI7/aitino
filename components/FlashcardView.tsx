import React, { useState, useEffect } from 'react';
import type { Flashcard } from '../types';
import { ChevronLeftIcon, ChevronRightIcon, RotateCwIcon } from './IconComponents';
import aitinoLibroImg from '/media/aitino_libro.svg';
import { analytics } from '../services/analytics';

interface FlashcardViewProps {
  flashcards: Flashcard[];
}

const cardColors = [
    'from-cyan-400 to-sky-500',
    'from-lime-300 to-emerald-500',
    'from-amber-300 to-orange-500',
    'from-fuchsia-500 to-purple-600',
    'from-rose-400 to-red-500',
    'from-yellow-300 to-lime-400'
];

export const FlashcardView: React.FC<FlashcardViewProps> = ({ flashcards }) => {
    const [currentIndex, setCurrentIndex] = useState(0);
    const [flippedIndices, setFlippedIndices] = useState<Set<number>>(new Set());
    const [touchStartX, setTouchStartX] = useState<number | null>(null);
    const [swipeDelta, setSwipeDelta] = useState<number>(0);
    
    // Track flashcard view on component mount
    useEffect(() => {
        if (flashcards && flashcards.length > 0) {
            analytics.trackFlashcardView();
        }
    }, []);

    const handleFlip = (index: number) => {
        const newFlipped = new Set(flippedIndices);
        const wasFlipped = newFlipped.has(index);
        if (wasFlipped) {
            newFlipped.delete(index);
        } else {
            newFlipped.add(index);
        }
        setFlippedIndices(newFlipped);
        
        // Track flashcard flip
        analytics.trackUserInteraction('flashcard_flip', { 
            card_index: index + 1,
            action: wasFlipped ? 'show_front' : 'show_back',
            term: flashcards[index]?.term 
        });
    };

    const handleNext = () => {
        setCurrentIndex((prev) => {
            const newIndex = (prev + 1) % flashcards.length;
            // Track flashcard navigation
            analytics.trackUserInteraction('flashcard_next', { 
                from_card: prev + 1, 
                to_card: newIndex + 1,
                total_cards: flashcards.length 
            });
            return newIndex;
        });
    };

    const handlePrev = () => {
        setCurrentIndex((prev) => {
            const newIndex = (prev - 1 + flashcards.length) % flashcards.length;
            // Track flashcard navigation
            analytics.trackUserInteraction('flashcard_prev', { 
                from_card: prev + 1, 
                to_card: newIndex + 1,
                total_cards: flashcards.length 
            });
            return newIndex;
        });
    };
    
    const handleTouchStart = (e: React.TouchEvent) => {
        setTouchStartX(e.touches[0].clientX);
    };

    const handleTouchMove = (e: React.TouchEvent) => {
        if (touchStartX === null) return;
        const delta = e.touches[0].clientX - touchStartX;
        setSwipeDelta(delta);
    };

    const handleTouchEnd = () => {
        if (Math.abs(swipeDelta) > 50) { // Swipe threshold
            if (swipeDelta > 0) {
                handlePrev();
            } else {
                handleNext();
            }
        }
        setTouchStartX(null);
        setSwipeDelta(0);
    };

    if (!flashcards || flashcards.length === 0) {
        return <p className="text-center text-slate-500">Nessuna carta della memoria disponibile per questo argomento.</p>;
    }

    return (
        <div className="flex flex-col items-center justify-center animate-fade-in space-y-4 w-full overflow-x-hidden">
            <div 
                className="w-full max-w-lg h-48 relative" 
                style={{ perspective: '1000px' }}
                onTouchStart={handleTouchStart}
                onTouchMove={handleTouchMove}
                onTouchEnd={handleTouchEnd}
            >
                {flashcards.map((card, index) => {
                    const isCurrent = index === currentIndex;
                    const isFlipped = flippedIndices.has(index);
                    
                    let transform;
                    if (isCurrent) {
                        const rotation = isFlipped ? 180 : 0;
                        transform = `translateX(${swipeDelta}px) rotateY(${rotation}deg)`;
                    } else {
                        const offset = (index - currentIndex) * 20;
                        const zOffset = -Math.abs(index - currentIndex) * 50;
                        const rotation = (index - currentIndex) * 10;
                        transform = `translateX(${offset}px) translateZ(${zOffset}px) rotateY(${rotation}deg)`;
                    }

                    return (
                        <div
                            key={index}
                            className={`absolute w-full h-full cursor-pointer ${isCurrent ? 'transition-transform duration-300 ease-in-out' : 'transition-all duration-700 ease-in-out'}`}
                            style={{ 
                                transform,
                                zIndex: flashcards.length - Math.abs(currentIndex - index),
                                transformStyle: 'preserve-3d',
                                opacity: isCurrent ? 1 : 0.5,
                                pointerEvents: isCurrent ? 'auto' : 'none',
                             }}
                            onClick={() => isCurrent && handleFlip(index)}
                        >
                            {/* Card Front */}
                            <div className={`absolute w-full h-full p-6 rounded-2xl shadow-2xl flex flex-col items-center justify-center text-white bg-gradient-to-br ${cardColors[index % cardColors.length]}`} style={{ backfaceVisibility: 'hidden' }}>
                                <div className="flex-grow flex flex-col items-center justify-center text-center">
                                    <span className="text-5xl mb-4">{card.emoji}</span>
                                    <h3 className="text-2xl font-bold">{card.term}</h3>
                                </div>
                                {!isFlipped && (
                                    <div className="flex items-center gap-1.5 text-white/70 text-xs mt-2 self-center">
                                        <RotateCwIcon className="w-3 h-3"/>
                                        <span>Clicca per girare</span>
                                    </div>
                                )}
                            </div>
                             {/* Card Back */}
                            <div className={`absolute w-full h-full p-6 rounded-2xl shadow-2xl flex flex-col items-center justify-center text-white bg-gradient-to-br ${cardColors[index % cardColors.length]}`} style={{ backfaceVisibility: 'hidden', transform: 'rotateY(180deg)'}}>
                                <p className="text-lg text-center leading-relaxed">{card.definition}</p>
                            </div>
                        </div>
                    );
                })}
            </div>
            <div className="flex items-center justify-between w-full max-w-lg px-4">
                <button onClick={handlePrev} className="p-3 rounded-full bg-slate-100 hover:bg-slate-200 transition">
                    <ChevronLeftIcon className="w-6 h-6 text-slate-700" />
                </button>
                 <div className="text-sm font-semibold text-slate-600">
                    Carta {currentIndex + 1} di {flashcards.length}
                </div>
                <button onClick={handleNext} className="p-3 rounded-full bg-slate-100 hover:bg-slate-200 transition">
                    <ChevronRightIcon className="w-6 h-6 text-slate-700" />
                </button>
            </div>
            <p className="text-slate-500 text-sm">Clicca o scorri la carta</p>
            
            {/* Personaggio AiTino con libro */}
            <div className="mt-6 flex justify-center">
                <img 
                    src={aitinoLibroImg} 
                    alt="AiTino con libro" 
                    className="w-24 h-24"
                />
            </div>
        </div>
    );
};