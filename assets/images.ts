// Centralizzazione degli import delle immagini SVG per evitare problemi in produzione
// Usando percorsi diretti dalla directory public, Vite può servire correttamente le immagini

const logoAitino = '/media/logo_aitino.png';
const logoAitinoHeader = '/media/logo_aitino_header.png';
const aitinoLibro = '/media/aitino_libro.png';
const aitinoBackchetta = '/media/aitino_bacchetta.png';
const dinoAitino = '/media/dino_aitino.png';

export {
  logoAitino,
  logoAitinoHeader,
  aitinoLibro,
  aitinoBackchetta,
  dinoAitino
};

// Esportazione di default per compatibilità
export default {
  logoAitino,
  logoAitinoHeader,
  aitinoLibro,
  aitinoBackchetta,
  dinoAitino
};
