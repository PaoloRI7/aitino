
/**
 * Ottiene le dimensioni di un'immagine senza caricare completamente il file,
 * per evitare un elevato consumo di memoria.
 * @param file Il file immagine.
 * @returns Una Promise che si risolve con larghezza e altezza.
 */
const getImageDimensions = (file: File): Promise<{width: number, height: number}> => {
    return new Promise((resolve, reject) => {
        const imageUrl = URL.createObjectURL(file);
        const img = new Image();
        img.onload = () => {
            resolve({ width: img.naturalWidth, height: img.naturalHeight });
            URL.revokeObjectURL(imageUrl); // Libera memoria immediatamente
        };
        img.onerror = (err) => {
            reject(new Error("Impossibile caricare le dimensioni dell'immagine."));
            URL.revokeObjectURL(imageUrl);
        };
        img.src = imageUrl;
    });
};


/**
 * Ridimensiona un file immagine in modo estremamente efficiente in termini di memoria,
 * utilizzando le capacità native del browser per evitare crash su mobile.
 * @param file Il file immagine da ridimensionare.
 * @param maxDimension La dimensione massima per larghezza o altezza.
 * @returns Una Promise che si risolve con un oggetto contenente l'URL visualizzabile (`url`) 
 * e l'ImageBitmap ridimensionato ed efficiente (`bitmap`).
 */
export const resizeImage = async (
    file: File, 
    maxDimension: number
): Promise<{ url: string, bitmap: ImageBitmap }> => {
    if (!window.createImageBitmap) {
        throw new Error("Il tuo browser non supporta una funzione essenziale per gestire le immagini. Prova ad aggiornarlo o usa un browser diverso come Chrome o Safari.");
    }
    
    let resizedBitmap: ImageBitmap | null = null;
    try {
        // 1. Ottieni le dimensioni originali in modo sicuro
        const originalDims = await getImageDimensions(file);
        
        let { width, height } = originalDims;

        // 2. Calcola le nuove dimensioni mantenendo l'aspect ratio
        if (width > height) {
            if (width > maxDimension) {
                height = Math.round(height * (maxDimension / width));
                width = maxDimension;
            }
        } else {
            if (height > maxDimension) {
                width = Math.round(width * (maxDimension / height));
                height = maxDimension;
            }
        }

        // 3. Usa createImageBitmap con opzioni di ridimensionamento.
        // Questa è la fase chiave: il browser ridimensiona l'immagine durante la decodifica,
        // senza mai caricare il bitmap a piena risoluzione in memoria.
        resizedBitmap = await createImageBitmap(file, {
            resizeWidth: width,
            resizeHeight: height,
            resizeQuality: 'high'
        });

        // 4. Crea un URL dati per la visualizzazione (necessario per CornerSelector)
        // Poiché il bitmap è già piccolo, questa operazione è sicura.
        const canvas = document.createElement('canvas');
        canvas.width = resizedBitmap.width;
        canvas.height = resizedBitmap.height;
        const ctx = canvas.getContext('2d');
        if (!ctx) {
            throw new Error("Impossibile ottenere il contesto 2D del canvas.");
        }
        ctx.drawImage(resizedBitmap, 0, 0);
        const url = canvas.toDataURL('image/jpeg', 0.9);
        
        console.log('[IMAGE_RESIZER] Dimensioni originali file:', originalDims);
        console.log('[IMAGE_RESIZER] Dimensioni calcolate per ridimensionamento:', { width, height });
        console.log('[IMAGE_RESIZER] Dimensioni effettive ImageBitmap:', { 
            width: resizedBitmap.width, 
            height: resizedBitmap.height 
        });
        console.log('[IMAGE_RESIZER] Fattore di scala rispetto all\'originale:', {
            scaleX: resizedBitmap.width / originalDims.width,
            scaleY: resizedBitmap.height / originalDims.height
        });

        // L'ImageBitmap restituito è già quello ridimensionato.
        // Il chiamante è responsabile della sua chiusura con .close()
        return { url, bitmap: resizedBitmap };

    } catch (e) {
        // Assicura la pulizia in caso di errore
        if (resizedBitmap) {
            resizedBitmap.close();
        }
        console.error("Errore durante il ridimensionamento dell'immagine:", e);
        throw new Error("Impossibile processare l'immagine. Potrebbe essere corrotta o in un formato non supportato.");
    }
};
