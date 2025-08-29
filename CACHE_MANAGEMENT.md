# Gestione Cache e Aggiornamenti PWA

## Problema Risolto
La PWA aveva una cache aggressiva che impediva di vedere le modifiche dopo il deploy. Questo documento spiega le soluzioni implementate.

## Modifiche Implementate

### 1. Service Worker Generato Automaticamente
- **VitePWA** genera automaticamente il service worker
- **Strategia Network-First** per file dell'app (HTML, JS, CSS)
- **Strategia Cache-First** per risorse statiche (immagini, font)
- **Controllo automatico aggiornamenti** gestito da VitePWA

### 2. Configurazione Vite (`vite.config.ts`)
- **Hash nei nomi dei file** per forzare l'aggiornamento
- **Headers no-cache** per il server di sviluppo
- **Plugin VitePWA** configurato per usare il service worker personalizzato

### 3. Gestione Aggiornamenti PWA
- **VitePWA** gestisce automaticamente la registrazione del service worker
- **Controllo aggiornamenti** automatico
- **Prompt per aggiornamenti** quando disponibili
- **Cache invalidation** automatica per nuove versioni

## Come Funziona

### Durante lo Sviluppo
1. Il server Vite serve i file con headers `no-cache`
2. VitePWA genera il service worker con strategia network-first
3. Gli aggiornamenti sono visibili immediatamente

### In Produzione
1. I file hanno hash univoci ad ogni build
2. VitePWA gestisce automaticamente gli aggiornamenti
3. La cache viene invalidata automaticamente per nuove versioni
4. Strategia network-first garantisce contenuti aggiornati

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
2. Controlla DevTools → Application → Service Workers
3. Fai una modifica e rideploya
4. VitePWA gestirà automaticamente l'aggiornamento

## Risoluzione Problemi

### Cache Non Si Aggiorna
1. Verifica che i file abbiano hash diversi nella cartella `dist/`
2. Controlla che `sw.js` sia stato rigenerato
3. Forza il refresh con Ctrl+F5

### Service Worker Non Si Registra
1. Verifica che `dist/sw.js` sia stato generato durante la build
2. Controlla la console per errori VitePWA
3. Assicurati che l'app sia servita via HTTPS (in produzione)

### Aggiornamenti Non Funzionano
1. Verifica che VitePWA sia configurato correttamente
2. Controlla che ci siano effettivamente modifiche nei file
3. VitePWA gestisce automaticamente il timing degli aggiornamenti

## Note Importanti

- **HTTPS Richiesto**: In produzione, il service worker funziona solo con HTTPS
- **Cache Versioning**: VitePWA gestisce automaticamente il versioning della cache
- **File Hash**: Vite genera automaticamente hash univoci per ogni build
- **Fallback Offline**: L'app funziona anche offline grazie al service worker

## Monitoraggio

Per monitorare il funzionamento:
1. Apri DevTools → Application → Service Workers
2. Verifica lo stato del service worker
3. Controlla la cache in Application → Storage → Cache Storage
4. Monitora la console per log di aggiornamenti