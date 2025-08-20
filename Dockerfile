# Multi-stage build per ottimizzare le dimensioni dell'immagine

# Stage 1: Build dell'applicazione
FROM node:18-alpine AS builder

WORKDIR /app

# Copia i file di configurazione delle dipendenze
COPY package*.json ./

# Installa le dipendenze (incluse devDependencies per il build)
RUN npm ci

# Copia il codice sorgente
COPY . .

# Build dell'applicazione per la produzione
RUN npm run build

# Stage 2: Serve dell'applicazione con Nginx
FROM nginx:alpine

# Copia i file buildati dal stage precedente
COPY --from=builder /app/dist /usr/share/nginx/html

# Copia la configurazione nginx personalizzata
COPY nginx.conf /etc/nginx/conf.d/default.conf

# Espone la porta 80
EXPOSE 80

# Avvia nginx
CMD ["nginx", "-g", "daemon off;"]