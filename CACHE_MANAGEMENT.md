# Gestione Cache e Aggiornamenti PWA

## Problema Risolto
La PWA aveva una cache aggressiva che impediva di vedere le modifiche dopo il deploy. Questo documento spiega le soluzioni implementate.

## Modifiche Implementate

### 1. Service Worker Personalizzato (`public/sw.js`)
- **Strategia Network-First** per file dell'app (HTML, JS, CSS, assets)
- **Strategia Cache-First** per risorse statiche (immagini, font)
- **Cache Name aggiornato** da `aitino-v1` a `aitino-v2`
- **Controllo automatico aggiornamenti** ogni 30 secondi

### 2. Configurazione Vite (`vite.config.ts`)
- **Hash nei nomi dei file** per forzare l'aggiornamento
- **Headers no-cache** per il server di sviluppo
- **Plugin VitePWA** configurato per usare il service worker personalizzato

### 3. Gestione Aggiornamenti nell'App (`App.tsx`)
- **Registrazione automatica** del service worker
- **Controllo aggiornamenti** ogni 30 secondi
- **Notifica utente** quando è disponibile una nuova versione
- **Ricaricamento automatico** su conferma dell'utente

## Come Funziona

### Durante lo Sviluppo
1. Il server Vite serve i file con headers `no-cache`
2. Il service worker usa strategia network-first per i file dell'app
3. Gli aggiornamenti sono visibili immediatamente

### In Produzione
1. I file hanno hash univoci ad ogni build
2. Il service worker controlla aggiornamenti ogni 30 secondi
3. L'utente viene notificato quando è disponibile una nuova versione
4. La cache viene aggiornata automaticamente

## Istruzioni per il Deploy

### 1. Build di Produzione
```bash
npm run build
```

### 2. Verifica Files Generati
I file in `dist/` dovrebbero avere hash univoci:
- `assets/index-[hash].js`
- `assets/index-[hash].css`
- `sw.js` (service worker personalizzato)

### 3. Deploy
Carica tutti i file in `dist/` sul server di produzione.

### 4. Verifica Funzionamento
1. Apri l'app in un browser
2. Controlla la console per "Service Worker registrato"
3. Fai una modifica e rideploya
4. Dopo 30 secondi dovresti vedere la notifica di aggiornamento

## Risoluzione Problemi

### Cache Non Si Aggiorna
1. Verifica che il `CACHE_NAME` sia cambiato in `sw.js`
2. Controlla che i file abbiano hash diversi
3. Forza il refresh con Ctrl+F5

### Service Worker Non Si Registra
1. Verifica che `sw.js` sia accessibile
2. Controlla la console per errori
3. Assicurati che l'app sia servita via HTTPS (in produzione)

### Notifiche di Aggiornamento Non Appaiono
1. Verifica che il service worker sia registrato
2. Controlla che ci siano effettivamente modifiche
3. Aspetta almeno 30 secondi per il controllo automatico

## Note Importanti

- **HTTPS Richiesto**: In produzione, il service worker funziona solo con HTTPS
- **Cache Versioning**: Cambia `CACHE_NAME` in `sw.js` per forzare aggiornamenti
- **File Hash**: Vite genera automaticamente hash univoci per ogni build
- **Fallback Offline**: L'app funziona anche offline grazie al service worker

## Monitoraggio

Per monitorare il funzionamento:
1. Apri DevTools → Application → Service Workers
2. Verifica lo stato del service worker
3. Controlla la cache in Application → Storage → Cache Storage
4. Monitora la console per log di aggiornamenti