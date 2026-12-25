import React from 'react';

/**
 * AiTinoCharacter — la mascotte "AiTino" (gattino mago) disegnata interamente in codice
 * come SVG inline e animata con CSS. Nessuna dipendenza esterna oltre a React.
 */

export interface AiTinoCharacterProps {
  /** Variante grafica della mascotte. */
  variant?: 'logo' | 'book' | 'wand' | 'dino';
  /** Larghezza renderizzata in pixel (il viewBox è quadrato). */
  size?: number;
  /** Classe CSS aggiuntiva applicata all'elemento root. */
  className?: string;
  /** Se `false`, l'SVG viene reso staticamente senza animazioni. */
  animated?: boolean;
  /** Nome accessibile della mascotte (aria-label). */
  title?: string;
}

// Palette brand AiTino.
const C = {
  coat: '#56368A',
  coatDark: '#3C3360',
  belly: '#EBD6B5',
  bellySoft: '#C1B6D5',
  hat: '#4F3382',
  star: '#FCCB14',
  eye: '#15069A',
  warm: '#E8A87C',
  white: '#FFFFFF',
  dino: '#43B08A',
  dinoDark: '#2E8B74',
  wand: '#8B5E34',
  bookPage: '#F6EEDB',
  bookPage2: '#FFFCF3',
} as const;

// Stella a 5 punte centrata sull'origine (usata per il cappello e la bacchetta).
const STAR_PATH =
  'M 0 -6 L 1.47 -2.02 L 5.71 -1.85 L 2.38 0.77 L 3.53 4.85 L 0 2.5 L -3.53 4.85 L -2.38 0.77 L -5.71 -1.85 L -1.47 -2.02 Z';

// Scintilla a 4 punte centrata sull'origine, dimensione unitaria (scalata via transform).
const SPARKLE_PATH =
  'M 0 -1 L 0.25 -0.25 L 1 0 L 0.25 0.25 L 0 1 L -0.25 0.25 L -1 0 L -0.25 -0.25 Z';

// Posizioni fisse (nessun Math.random a runtime) delle scintille decorative.
const SPARKLES = [
  { x: 20, y: 42, r: 3.2, delay: '0s', dur: '1.9s' },
  { x: 101, y: 34, r: 2.6, delay: '0.5s', dur: '2.3s' },
  { x: 24, y: 96, r: 2.8, delay: '0.9s', dur: '2.1s' },
  { x: 103, y: 90, r: 3.1, delay: '0.3s', dur: '1.7s' },
  { x: 62, y: 12, r: 2.2, delay: '1.2s', dur: '2.5s' },
];

const AITINO_STYLES = `
@keyframes aitino-float {
  0%, 100% { transform: translateY(0); }
  50% { transform: translateY(-3.5px); }
}
@keyframes aitino-blink {
  0%, 90%, 100% { transform: scaleY(1); }
  94% { transform: scaleY(0.12); }
}
@keyframes aitino-tail-wag {
  0%, 100% { transform: rotate(-7deg); }
  50% { transform: rotate(9deg); }
}
@keyframes aitino-dino-tail {
  0%, 100% { transform: rotate(-9deg); }
  50% { transform: rotate(7deg); }
}
@keyframes aitino-twinkle {
  0%, 100% { opacity: 0.15; transform: scale(0.55); }
  50% { opacity: 1; transform: scale(1); }
}
@keyframes aitino-book-flip {
  0%, 100% { transform: rotate(0deg); }
  50% { transform: rotate(-9deg); }
}
@keyframes aitino-wand-pulse {
  0%, 100% { opacity: 0.35; transform: scale(0.75); }
  50% { opacity: 1; transform: scale(1.2); }
}
@media (prefers-reduced-motion: reduce) {
  .aitino-root,
  .aitino-root * {
    animation: none !important;
  }
}
`;

let aitinoStyleInjected = false;

function injectAitinoStyles(): void {
  if (aitinoStyleInjected || typeof document === 'undefined') {
    return;
  }
  aitinoStyleInjected = true;
  const styleEl = document.createElement('style');
  styleEl.setAttribute('data-aitino-character', '');
  styleEl.textContent = AITINO_STYLES;
  document.head.appendChild(styleEl);
}

export const AiTinoCharacter: React.FC<AiTinoCharacterProps> = ({
  variant = 'logo',
  size = 120,
  className = '',
  animated = true,
  title = 'AiTino',
}) => {
  React.useEffect(() => {
    injectAitinoStyles();
  }, []);

  // Restituisce lo stile di animazione solo se `animated` è true.
  const anim = (props: React.CSSProperties): React.CSSProperties | undefined =>
    animated ? props : undefined;

  const isDino = variant === 'dino';

  return (
    <svg
      xmlns="http://www.w3.org/2000/svg"
      viewBox="0 0 120 120"
      width={size}
      height={size}
      role="img"
      aria-label={title}
      className={`aitino-root ${className}`}
      style={{ display: 'block' }}
    >
      <g style={anim({ animation: 'aitino-float 3.4s ease-in-out infinite' })}>
        {/* Coda da dinosauro (dietro il corpo) */}
        {isDino && (
          <g
            style={anim({
              transformBox: 'view-box',
              transformOrigin: '74px 92px',
              animation: 'aitino-dino-tail 1.9s ease-in-out infinite',
            })}
          >
            <path
              d="M 74 92 C 94 100, 108 84, 100 72 C 94 64, 82 68, 88 78"
              fill="none"
              stroke={C.dino}
              strokeWidth={9}
              strokeLinecap="round"
            />
            <path d="M 100 72 l 5 -4 l -2 6 Z" fill={C.dinoDark} />
          </g>
        )}

        {/* Coda a ricciolo del gatto (tutte le varianti tranne il dino) */}
        {!isDino && (
          <g
            style={anim({
              transformBox: 'view-box',
              transformOrigin: '78px 94px',
              animation: 'aitino-tail-wag 1.7s ease-in-out infinite',
            })}
          >
            <path
              d="M 78 94 C 96 102, 108 88, 99 76 C 93 67, 80 71, 85 82"
              fill="none"
              stroke={C.coat}
              strokeWidth={7}
              strokeLinecap="round"
            />
          </g>
        )}

        {/* Corpo e pancia */}
        <ellipse cx={60} cy={90} rx={24} ry={20} fill={C.coat} />
        <ellipse cx={60} cy={92} rx={15} ry={14} fill={C.belly} />
        <ellipse cx={50} cy={107} rx={6.5} ry={4} fill={C.coat} />
        <ellipse cx={70} cy={107} rx={6.5} ry={4} fill={C.coat} />

        {/* Testa */}
        <circle cx={60} cy={58} r={26} fill={C.coat} />

        {/* Orecchie appuntite */}
        <path d="M 40 46 L 43 24 L 58 40 Z" fill={C.coat} />
        <path d="M 80 46 L 77 24 L 62 40 Z" fill={C.coat} />
        <path d="M 45 42 L 47 31 L 54 39 Z" fill={C.warm} />
        <path d="M 75 42 L 73 31 L 66 39 Z" fill={C.warm} />

        {/* Occhi (con blink) */}
        <g
          style={anim({
            transformBox: 'view-box',
            transformOrigin: '60px 57px',
            animation: 'aitino-blink 4.2s ease-in-out infinite',
          })}
        >
          <ellipse cx={49} cy={57} rx={5.4} ry={6.4} fill={C.eye} />
          <ellipse cx={71} cy={57} rx={5.4} ry={6.4} fill={C.eye} />
          <circle cx={47.2} cy={54} r={1.8} fill={C.white} />
          <circle cx={69.2} cy={54} r={1.8} fill={C.white} />
        </g>

        {/* Muso e bocca */}
        <path d="M 56.5 65 Q 60 63.6 63.5 65 L 60 69.5 Z" fill={C.warm} />
        <path
          d="M 60 69.5 Q 57 72.5 54 70.5"
          fill="none"
          stroke={C.coatDark}
          strokeWidth={1.3}
          strokeLinecap="round"
        />
        <path
          d="M 60 69.5 Q 63 72.5 66 70.5"
          fill="none"
          stroke={C.coatDark}
          strokeWidth={1.3}
          strokeLinecap="round"
        />

        {/* Baffi */}
        <g
          stroke={C.coatDark}
          strokeWidth={1.3}
          strokeLinecap="round"
          opacity={0.85}
        >
          <path d="M 44 62 L 29 59" />
          <path d="M 44 66 L 28 66" />
          <path d="M 44 70 L 29 73" />
          <path d="M 76 62 L 91 59" />
          <path d="M 76 66 L 92 66" />
          <path d="M 76 70 L 91 73" />
        </g>

        {/* Cappello da mago con stella dorata */}
        <ellipse cx={60} cy={40} rx={31} ry={7} fill={C.hat} />
        <path
          d="M 37 40 C 42 22, 54 11, 65 8 C 70 17, 74 30, 83 40 Z"
          fill={C.hat}
        />
        <path
          d="M 40 38 Q 60 30 81 38"
          fill="none"
          stroke={C.coatDark}
          strokeWidth={2.5}
          opacity={0.5}
        />
        <g transform="translate(60 24)">
          <path d={STAR_PATH} fill={C.star} />
        </g>

        {/* Costume da dinosauro */}
        {isDino && (
          <g>
            <path
              d="M 33 60 C 31 33 45 23 60 23 C 75 23 89 33 87 60 C 85 43 75 39 60 39 C 45 39 35 43 33 60 Z"
              fill={C.dino}
            />
            <path d="M 44 27 l 2 -8 l 5 6 Z" fill={C.dinoDark} />
            <path d="M 53 23 l 3 -9 l 4 7 Z" fill={C.dinoDark} />
            <path d="M 63 23 l 3 -9 l 4 7 Z" fill={C.dinoDark} />
            <path d="M 72 27 l 3 -8 l 4 6 Z" fill={C.dinoDark} />
          </g>
        )}

        {/* Variante: libro aperto */}
        {variant === 'book' && (
          <g>
            <path
              d="M 38 92 Q 50 88 60 92 L 60 110 Q 50 106 38 110 Z"
              fill={C.bookPage}
              stroke={C.coatDark}
              strokeWidth={1.2}
            />
            <path
              d="M 43 96 L 56 98"
              stroke={C.bellySoft}
              strokeWidth={1.2}
              strokeLinecap="round"
            />
            <path
              d="M 43 100 L 55 102"
              stroke={C.bellySoft}
              strokeWidth={1.2}
              strokeLinecap="round"
            />
            <path
              d="M 43 104 L 54 106"
              stroke={C.bellySoft}
              strokeWidth={1.2}
              strokeLinecap="round"
            />
            <g
              style={anim({
                transformBox: 'view-box',
                transformOrigin: '60px 101px',
                animation: 'aitino-book-flip 3s ease-in-out infinite',
              })}
            >
              <path
                d="M 82 92 Q 70 88 60 92 L 60 110 Q 70 106 82 110 Z"
                fill={C.bookPage2}
                stroke={C.coatDark}
                strokeWidth={1.2}
              />
              <path
                d="M 64 96 L 77 98"
                stroke={C.bellySoft}
                strokeWidth={1.2}
                strokeLinecap="round"
              />
              <path
                d="M 64 100 L 76 102"
                stroke={C.bellySoft}
                strokeWidth={1.2}
                strokeLinecap="round"
              />
              <path
                d="M 64 104 L 75 106"
                stroke={C.bellySoft}
                strokeWidth={1.2}
                strokeLinecap="round"
              />
            </g>
            <path d="M 60 92 L 60 110" stroke={C.coatDark} strokeWidth={1.4} />
            <circle cx={40} cy={102} r={6} fill={C.coat} />
            <circle cx={80} cy={102} r={6} fill={C.coat} />
          </g>
        )}

        {/* Variante: bacchetta magica sollevata */}
        {variant === 'wand' && (
          <g>
            <path
              d="M 74 92 L 96 44"
              stroke={C.wand}
              strokeWidth={3.4}
              strokeLinecap="round"
            />
            <circle cx={74} cy={92} r={6} fill={C.coat} />
            <g transform="translate(97 42)">
              <g
                style={anim({
                  transformBox: 'fill-box',
                  transformOrigin: 'center',
                  animation: 'aitino-wand-pulse 1.6s ease-in-out infinite',
                })}
              >
                <path d={STAR_PATH} fill={C.star} />
              </g>
            </g>
            <g transform="translate(88 30)" aria-hidden="true">
              <g
                style={anim({
                  transformBox: 'fill-box',
                  transformOrigin: 'center',
                  animation: 'aitino-twinkle 1.3s ease-in-out infinite',
                })}
              >
                <path d={SPARKLE_PATH} transform="scale(2.4)" fill={C.star} />
              </g>
            </g>
            <g transform="translate(107 52)" aria-hidden="true">
              <g
                style={anim({
                  transformBox: 'fill-box',
                  transformOrigin: 'center',
                  animation: 'aitino-twinkle 1.7s ease-in-out infinite',
                  animationDelay: '0.4s',
                })}
              >
                <path d={SPARKLE_PATH} transform="scale(1.9)" fill={C.white} />
              </g>
            </g>
          </g>
        )}
      </g>

      {/* Scintille decorative con twinkle */}
      {SPARKLES.map((s, i) => (
        <g key={`spark-${i}`} transform={`translate(${s.x} ${s.y})`} aria-hidden="true">
          <g
            style={anim({
              transformBox: 'fill-box',
              transformOrigin: 'center',
              animation: `aitino-twinkle ${s.dur} ease-in-out infinite`,
              animationDelay: s.delay,
            })}
          >
            <path d={SPARKLE_PATH} transform={`scale(${s.r})`} fill={C.star} />
          </g>
        </g>
      ))}
    </svg>
  );
};

export default AiTinoCharacter;
