// Centralizzazione degli import delle immagini SVG per evitare problemi in produzione
// Usando import invece di percorsi diretti, Vite può processare correttamente le immagini

import logoAitino from '../public/media/logo_aitino.svg';
import aitinoLibro from '../public/media/aitino_libro.svg';
import aitinoBackchetta from '../public/media/aitino_bacchetta.svg';
import dinoAitino from '../public/media/dino_aitino.svg';

export {
  logoAitino,
  aitinoLibro,
  aitinoBackchetta,
  dinoAitino
};

// Esportazione di default per compatibilità
export default {
  logoAitino,
  aitinoLibro,
  aitinoBackchetta,
  dinoAitino
};