// Centralizzazione degli import delle immagini SVG per evitare problemi in produzione
// Usando percorsi diretti dalla directory public, Vite può servire correttamente le immagini

const logoAitino = '/media/logo_aitino.png';
const aitinoLibro = '/media/aitino_libro.svg';
const aitinoBackchetta = '/media/aitino_bacchetta.svg';
const dinoAitino = '/media/dino_aitino.svg';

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
