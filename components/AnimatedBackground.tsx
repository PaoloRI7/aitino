import React from 'react';

// Configuration for blobs
const blobs = [
  { className: 'w-72 h-72 bg-gradient-to-br from-teal-400 to-blue-500 opacity-30', style: { top: '5%', left: '10%', animationDuration: '22s' } },
  { className: 'w-80 h-80 bg-gradient-to-br from-yellow-400 to-orange-500 opacity-30', style: { top: '60%', left: '70%', animationDuration: '25s', animationDelay: '-5s' } },
  { className: 'w-64 h-64 bg-gradient-to-br from-pink-500 to-purple-600 opacity-30', style: { top: '30%', left: '40%', animationDuration: '18s', animationDelay: '-10s' } },
  { className: 'w-56 h-56 bg-gradient-to-br from-green-400 to-cyan-400 opacity-20', style: { top: '80%', left: '5%', animationDuration: '20s', animationDelay: '-2s' } }
];

// Configuration for floating emojis
const emojis = [
  { emoji: '✨', style: { left: '10%', fontSize: '3rem', animationDuration: '15s', animationDelay: '0s' } },
  { emoji: '📖', style: { left: '20%', fontSize: '2rem', animationDuration: '12s', animationDelay: '-5s' } },
  { emoji: '✨', style: { left: '35%', fontSize: '2.5rem', animationDuration: '18s', animationDelay: '-2s' } },
  { emoji: '📖', style: { left: '50%', fontSize: '3.5rem', animationDuration: '10s', animationDelay: '-10s' } },
  { emoji: '✨', style: { left: '65%', fontSize: '2rem', animationDuration: '14s', animationDelay: '-7s' } },
  { emoji: '📖', style: { left: '80%', fontSize: '2.8rem', animationDuration: '16s', animationDelay: '-3s' } },
  { emoji: '🌟', style: { left: '90%', fontSize: '2.2rem', animationDuration: '20s', animationDelay: '0s' } },
  { emoji: '📚', style: { left: '5%', fontSize: '3rem', animationDuration: '13s', animationDelay: '-8s' } },
];


export const AnimatedBackground: React.FC = () => {
    return (
        <div className="fixed top-0 left-0 w-full h-full bg-gradient-to-br from-cyan-100 to-purple-200 -z-10 overflow-hidden" aria-hidden="true">
            {blobs.map((blob, i) => (
                <div key={`blob-${i}`} className={`blob ${blob.className}`} style={blob.style} />
            ))}
            {emojis.map((item, i) => (
                 <span key={`emoji-${i}`} className="emoji-float" style={item.style}>
                    {item.emoji}
                 </span>
            ))}
        </div>
    );
};