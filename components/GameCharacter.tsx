import React from 'react';

interface GameCharacterProps {
  isJumping: boolean;
  customSvg?: string; // SVG fornito dall'utente
  size?: number;
}

export const GameCharacter: React.FC<GameCharacterProps> = ({ 
  isJumping, 
  customSvg, 
  size = 40 
}) => {
  // Se è fornito un SVG personalizzato, lo usa
  if (customSvg) {
    return (
      <img
        src={customSvg}
        alt="Personaggio del gioco"
        className={`transition-all duration-300 ${isJumping ? 'animate-bounce' : ''}`}
        style={{ width: size, height: size, objectFit: 'contain' }}
      />
    );
  }

  // Altrimenti usa il personaggio di default (emoji gatto)
  return (
    <div
      className={`w-10 h-10 bg-orange-500 rounded-full border-2 border-orange-600 transition-all duration-300 flex items-center justify-center text-white font-bold ${
        isJumping ? 'animate-bounce' : ''
      }`}
      style={{ width: size, height: size }}
    >
      🐱
    </div>
  );
};