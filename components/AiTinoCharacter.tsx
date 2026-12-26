const illustrations = {
  logo: '/media/logo_aitino.svg',
  book: '/media/aitino_libro.svg',
  wand: '/media/aitino_bacchetta.svg',
  dino: '/media/dino_aitino.svg',
} as const;

export interface AiTinoCharacterProps {
  variant?: keyof typeof illustrations;
  size?: number;
  className?: string;
  animated?: boolean;
  title?: string;
}

export function AiTinoCharacter({
  variant = 'logo', size = 120, className = '', animated = true, title = 'AiTino',
}: AiTinoCharacterProps) {
  return (
    <span className={`inline-block align-middle ${className}`} style={{ width: size, height: size }}>
      <img src={illustrations[variant]} width={size} height={size} draggable={false}
        alt={title} className={`h-full w-full object-contain ${animated ? `aitino-illustration aitino-${variant}` : ''}`} />
    </span>
  );
}

export default AiTinoCharacter;
