// Centralizzazione degli import delle immagini SVG per evitare problemi in produzione
// Usando import invece di percorsi diretti, Vite può processare correttamente le immagini

import logoAitino from '/media/logo_aitino.svg';
import aitinoLibro from '/media/aitino_libro.svg';
import aitinoBackchetta from '/media/aitino_bacchetta.svg';
import dinoAitino from '/media/dino_aitino.svg';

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