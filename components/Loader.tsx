import React from 'react';
import { AiTinoCharacter } from './AiTinoCharacter';

interface LoaderProps {
    message?: string;
    description?: string;
}

const sparkles = [
  { top: '15%', left: '10%', size: '8px', duration: '1.5s', delay: '0s', color: 'bg-yellow-300' },
  { top: '25%', left: '85%', size: '12px', duration: '1.2s', delay: '0.3s', color: 'bg-white' },
  { top: '80%', left: '90%', size: '10px', duration: '1.8s', delay: '0.1s', color: 'bg-cyan-200' },
  { top: '90%', left: '20%', size: '8px', duration: '1.3s', delay: '0.6s', color: 'bg-yellow-300' },
  { top: '5%', left: '50%', size: '14px', duration: '1.6s', delay: '0.2s', color: 'bg-white' },
  { top: '60%', left: '5%', size: '10px', duration: '1.4s', delay: '0.8s', color: 'bg-cyan-200' },
  { top: '40%', left: '95%', size: '7px', duration: '2s', delay: '0.5s', color: 'bg-yellow-300' },
  { top: '70%', left: '50%', size: '9px', duration: '1.7s', delay: '0.4s', color: 'bg-white' },
];


export const Loader: React.FC<LoaderProps> = ({ message, description }) => {
  return (
    <div className="flex flex-col items-center justify-center p-8 space-y-6 w-full h-full">
      <div className="relative w-40 h-40 flex items-center justify-center">
        <AiTinoCharacter
          variant="logo"
          size={72}
          title="AiTino Logo"
            className="absolute z-10 motion-safe:animate-bounce"
        />
        {sparkles.map((s, i) => (
          <div
            key={i}
            className={`sparkle ${s.color}`}
            style={{
              top: s.top,
              left: s.left,
              width: s.size,
              height: s.size,
              animationDuration: s.duration,
              animationDelay: s.delay,
            }}
          />
        ))}
      </div>
      <p className="text-xl font-bold text-slate-800 drop-shadow-sm">{message || "Preparo gli incantesimi..."}</p>
      <p className="text-slate-600 text-center max-w-sm drop-shadow-sm">{description || "Il gattino mago sta mescolando le sue pozioni di conoscenza. Un attimo di pazienza!"}</p>
    </div>
  );
};
