#!/bin/sh
set -e

# Genera l'autenticazione Basic Auth
if [ -n "$VITE_VOICE_API_USERNAME" ] && [ -n "$VITE_VOICE_API_PASSWORD" ]; then
  export voice_api_auth=$(echo -n "$VITE_VOICE_API_USERNAME:$VITE_VOICE_API_PASSWORD" | base64)
else
  echo "Warning: Voice API credentials not set"
  export voice_api_auth=""
fi

# Sostituisci le variabili nella configurazione nginx
envsubst '$voice_api_auth' < /etc/nginx/conf.d/default.conf.template > /etc/nginx/conf.d/default.conf

# Avvia nginx
exec nginx -g "daemon off;"
