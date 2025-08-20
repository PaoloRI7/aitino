// services/imageProcessor.ts
import type { Point } from '../types';

/**
 * Attende che OpenCV.js sia caricato e pronto.
 * Include un timeout per evitare blocchi indefiniti.
 */
const cvReady = new Promise<void>((resolve, reject) => {
    const startTime = Date.now();
    const timeout = 30000; // 30 secondi di timeout

    const checkCvIsReady = () => {
        if (window.cv && typeof window.cv.imread === 'function') {
            resolve();
        } else if (Date.now() - startTime > timeout) {
            reject(new Error("Timeout: OpenCV.js non è riuscito a caricarsi in 30 secondi."));
        } else {
            setTimeout(checkCvIsReady, 100);
        }
    };
    checkCvIsReady();
});


/**
 * Pre-processa un'immagine usando 4 punti forniti dall'utente per
 * ritagliare e raddrizzare la prospettiva.
 * @param imageBitmap L'ImageBitmap dell'immagine da processare.
 * @param userPoints I quattro punti {x, y} selezionati dall'utente.
 * @returns Un data URL dell'immagine processata.
 */
export const processImageWithCorners = async (imageBitmap: ImageBitmap, userPoints: Point[]): Promise<string> => {
  try {
    await cvReady;
    const cv = window.cv;
    
    // CORREZIONE: cv.imread non accetta direttamente ImageBitmap.
    // Dobbiamo prima disegnarlo su un canvas temporaneo.
    const tempCanvas = document.createElement('canvas');
    tempCanvas.width = imageBitmap.width;
    tempCanvas.height = imageBitmap.height;
    const ctx = tempCanvas.getContext('2d');
    if (!ctx) {
        throw new Error("Impossibile ottenere il contesto 2D del canvas temporaneo per l'elaborazione.");
    }
    ctx.drawImage(imageBitmap, 0, 0, imageBitmap.width, imageBitmap.height);
    const src = cv.imread(tempCanvas);
    
    console.log('[IMAGE_PROCESSOR] Punti ricevuti dall\'utente:', userPoints);
    console.log('[IMAGE_PROCESSOR] Dimensioni ImageBitmap:', { width: imageBitmap.width, height: imageBitmap.height });
    
    // Ordina i punti per ottenere [top-left, top-right, bottom-right, bottom-left]
    const points = [...userPoints].sort((a, b) => a.y - b.y);
    const [p1, p2, p3, p4] = points;
    const topPoints = [p1, p2].sort((a,b) => a.x - b.x);
    const bottomPoints = [p3, p4].sort((a,b) => a.x - b.x);
    const sortedPoints = [topPoints[0], topPoints[1], bottomPoints[1], bottomPoints[0]];
    
    console.log('[IMAGE_PROCESSOR] Punti dopo ordinamento:', sortedPoints);
    console.log('[IMAGE_PROCESSOR] Ordine punti: [top-left, top-right, bottom-right, bottom-left]');

    const widthA = Math.hypot(sortedPoints[2].x - sortedPoints[3].x, sortedPoints[2].y - sortedPoints[3].y);
    const widthB = Math.hypot(sortedPoints[1].x - sortedPoints[0].x, sortedPoints[1].y - sortedPoints[0].y);
    const maxWidth = Math.max(widthA, widthB);

    const heightA = Math.hypot(sortedPoints[1].x - sortedPoints[2].x, sortedPoints[1].y - sortedPoints[2].y);
    const heightB = Math.hypot(sortedPoints[0].x - sortedPoints[3].x, sortedPoints[0].y - sortedPoints[3].y);
    const maxHeight = Math.max(heightA, heightB);
    
    console.log('[IMAGE_PROCESSOR] Dimensioni calcolate:', { 
      widthA: Math.round(widthA), 
      widthB: Math.round(widthB), 
      maxWidth: Math.round(maxWidth),
      heightA: Math.round(heightA), 
      heightB: Math.round(heightB), 
      maxHeight: Math.round(maxHeight)
    });

    const destCoords = cv.matFromArray(4, 1, cv.CV_32FC2, [0, 0, maxWidth, 0, maxWidth, maxHeight, 0, maxHeight]);
    const srcCoords = cv.matFromArray(4, 1, cv.CV_32FC2, [sortedPoints[0].x, sortedPoints[0].y, sortedPoints[1].x, sortedPoints[1].y, sortedPoints[2].x, sortedPoints[2].y, sortedPoints[3].x, sortedPoints[3].y]);

    const transformMatrix = cv.getPerspectiveTransform(srcCoords, destCoords);
    const warped = new cv.Mat();
    const dsize = new cv.Size(maxWidth, maxHeight);
    cv.warpPerspective(src, warped, transformMatrix, dsize, cv.INTER_LINEAR, cv.BORDER_CONSTANT, new cv.Scalar());

    const canvas = document.createElement('canvas');
    cv.imshow(canvas, warped);
    const resultUrl = canvas.toDataURL('image/jpeg');
    
    // Pulisci i Mat di OpenCV per liberare memoria
    src.delete(); warped.delete(); transformMatrix.delete(); srcCoords.delete(); destCoords.delete();

    return resultUrl;
  } catch (e) {
    console.error("Errore nell'elaborazione OpenCV:", e);
    throw new Error("Errore durante la correzione della prospettiva dell'immagine.");
  }
};

declare global {
    interface Window {
        cv: any;
    }
}