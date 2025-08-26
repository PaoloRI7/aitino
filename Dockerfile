# Multi-stage build per ottimizzare le dimensioni dell'immagine

# Stage 1: Build dell'applicazione
FROM node:18-alpine AS builder

WORKDIR /app

# Definisci gli ARG per le variabili d'ambiente necessarie al build
ARG VITE_SUPABASE_URL
ARG VITE_SUPABASE_ANON_KEY
ARG VITE_MISTRAL_API_KEY
ARG VITE_VOICE_API_USERNAME
ARG VITE_VOICE_API_PASSWORD

# Esporta le variabili d'ambiente per il processo di build
ENV VITE_SUPABASE_URL=$VITE_SUPABASE_URL
ENV VITE_SUPABASE_ANON_KEY=$VITE_SUPABASE_ANON_KEY
ENV VITE_MISTRAL_API_KEY=$VITE_MISTRAL_API_KEY
ENV VITE_VOICE_API_USERNAME=$VITE_VOICE_API_USERNAME
ENV VITE_VOICE_API_PASSWORD=$VITE_VOICE_API_PASSWORD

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

# Installa envsubst per la sostituzione delle variabili d'ambiente
RUN apk add --no-cache gettext

# Variabili d'ambiente per l'autenticazione API vocale
ENV VITE_VOICE_API_USERNAME=""
ENV VITE_VOICE_API_PASSWORD=""

# Copia i file buildati dal stage precedente
COPY --from=builder /app/dist /usr/share/nginx/html

# Copia la configurazione nginx come template
COPY nginx.conf /etc/nginx/conf.d/default.conf.template

# Crea lo script di avvio
RUN echo '#!/bin/sh' > /docker-entrypoint.sh && \
    echo 'set -e' >> /docker-entrypoint.sh && \
    echo '' >> /docker-entrypoint.sh && \
    echo '# Genera l\'autenticazione Basic Auth' >> /docker-entrypoint.sh && \
    echo 'if [ -n "$VITE_VOICE_API_USERNAME" ] && [ -n "$VITE_VOICE_API_PASSWORD" ]; then' >> /docker-entrypoint.sh && \
    echo '  export voice_api_auth=$(echo -n "$VITE_VOICE_API_USERNAME:$VITE_VOICE_API_PASSWORD" | base64)' >> /docker-entrypoint.sh && \
    echo 'else' >> /docker-entrypoint.sh && \
    echo '  echo "Warning: Voice API credentials not set"' >> /docker-entrypoint.sh && \
    echo '  export voice_api_auth=""' >> /docker-entrypoint.sh && \
    echo 'fi' >> /docker-entrypoint.sh && \
    echo '' >> /docker-entrypoint.sh && \
    echo '# Sostituisci le variabili nella configurazione nginx' >> /docker-entrypoint.sh && \
    echo 'envsubst '\''$voice_api_auth'\'' < /etc/nginx/conf.d/default.conf.template > /etc/nginx/conf.d/default.conf' >> /docker-entrypoint.sh && \
    echo '' >> /docker-entrypoint.sh && \
    echo '# Avvia nginx' >> /docker-entrypoint.sh && \
    echo 'exec nginx -g "daemon off;"' >> /docker-entrypoint.sh && \
    chmod +x /docker-entrypoint.sh

# Espone la porta 80
EXPOSE 80

# Usa lo script di avvio personalizzato
CMD ["/docker-entrypoint.sh"]