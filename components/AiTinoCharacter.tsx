const fur = '#19163c', violet = '#6850a5', gold = '#ffca27';
const spark = 'M0 -5 1.6 -1.7 5 -1 2.5 1.4 3 5 0 3.1 -3.3 5 -2.6 1.4 -5 -1 -1.6 -1.7Z';

function Hat() {
  return <g className="rig-hat" stroke={fur} strokeWidth="2.8" strokeLinejoin="round">
    <path fill={violet} d="M25 37Q39 11 55 5Q64 1 74 13L63 16L67 40Z"/>
    <path fill="#9877ce" stroke="none" d="M31 33Q47 9 58 8Q46 17 41 34Z"/>
    <path fill={violet} d="M11 39Q18 29 44 33Q70 36 83 48Q87 56 75 54Q61 44 41 41Q20 37 15 46Q9 45 11 39Z"/>
    <g fill={gold} stroke="none"><path d={spark} transform="translate(51 24)"/><path d={spark} transform="translate(59 15) scale(.68)"/></g>
  </g>;
}

export interface AiTinoCharacterProps {
  variant?: 'logo' | 'book' | 'wand' | 'dino';
  size?: number;
  className?: string;
  animated?: boolean;
  title?: string;
}

export function AiTinoCharacter({
  variant = 'logo', size = 120, className = '', animated = true, title = 'AiTino',
}: AiTinoCharacterProps) {
  const dino = variant === 'dino', book = variant === 'book', portrait = variant === 'logo';
  return <svg viewBox={portrait ? '5 0 85 88' : '0 0 104 116'} width={size} height={size}
    role={title ? 'img' : undefined} aria-label={title || undefined} aria-hidden={!title || undefined}
    className={`inline-block align-middle rig-${variant} ${animated ? 'rig-live' : ''} ${className}`}>
    {!portrait && <g fill={fur}>
      <path className="rig-tail" d="M45 96Q21 108 12 88Q7 74 12 72Q16 71 18 82Q22 91 42 86Z"/>
      <path d="M36 76Q31 89 32 104Q47 113 64 103Q63 85 59 78Z"/>
      <ellipse className="rig-foot" cx="37" cy="106" rx="9" ry="5"/><ellipse className="rig-foot other" cx="58" cy="106" rx="9" ry="5"/>
      <path fill={violet} d="M31 78Q45 84 61 77L63 85Q49 92 31 84Z"/>
      <path fill={gold} d={spark} transform="translate(48 85) scale(.7)"/>
    </g>}
    <g className="rig-head">
      <path fill={fur} d={dino ? 'M26 39Q40 28 59 38Q75 43 86 52Q98 53 96 62L86 65 80 61 78 68 71 64Q70 80 53 83Q26 85 21 65Z' :
        'M16 46Q12 29 16 16Q20 11 34 33Q46 28 61 34Q76 17 81 20Q85 22 79 48Q89 72 69 81Q49 90 28 80Q11 73 16 46Z'}/>
      {!dino && <path fill="#634d81" d="M19 22L29 34 20 38ZM75 27L72 41 65 37Z"/>}
      <Hat/>
      <g className="rig-eyes">
        {(dino ? [68] : [34,61]).map(x => <g key={x}>
          <ellipse cx={x} cy="56" rx="5.9" ry="7.3" fill="#fff7e8"/>
          <ellipse cx={x+.9} cy="56.8" rx="3.7" ry="5.3" fill={fur}/>
          <circle cx={x-.5} cy="54.5" r="1.3" fill="white"/>
        </g>)}
      </g>
      {!dino && <g>
        <path fill="#f49da9" d="M42 71Q47 75 53 70Q52 80 46 77Z"/>
        <path fill="#68547d" d="M43 65Q47 62 51 65Q51 67 47 69Q43 67 43 65Z"/>
        <path fill="none" stroke="#524466" strokeWidth="1.6" strokeLinecap="round" d="M47 68Q45 74 40 70M47 68Q49 74 55 70M21 63L8 61M21 68L9 70M74 64L86 66M73 70L84 74"/>
      </g>}
    </g>
    {book && <g strokeLinejoin="round">
      <path fill="#297f84" stroke={fur} strokeWidth="2" d="M18 83Q34 79 48 88Q61 79 78 82L76 103Q63 101 48 109Q34 103 19 105Z"/>
      <path fill="#f5e4bd" d="M21 81Q35 80 48 88V105Q35 98 21 100ZM48 88Q63 80 74 81V99Q60 99 48 105Z"/>
      <g className="rig-page"><path fill="#fff9e7" d="M48 88Q62 74 72 76L73 96Q60 97 48 105Z"/>
        <path stroke="#cbb99b" d="M53 89L66 83M53 94L68 88"/></g>
      <ellipse cx="20" cy="95" rx="5" ry="7" fill={fur}/><ellipse cx="76" cy="94" rx="5" ry="7" fill={fur}/>
    </g>}
    {variant === 'wand' && <g className="rig-arm">
      <path stroke="#795145" strokeWidth="4" strokeLinecap="round" d="M64 91L86 54"/>
      <ellipse fill={fur} cx="65" cy="90" rx="8" ry="6"/>
      <path fill={gold} d={spark} transform="translate(87 52) scale(1.4)"/>
      <path className="rig-glint" fill="#f4bc40" d="M94 32l2 5 4 2-4 2-2 5-2-5-4-2 4-2Z"/>
    </g>}
  </svg>;
}

export default AiTinoCharacter;
